import { Hono } from 'hono'
import { generateId, hashPassword } from '../utils/auth'
import { z } from 'zod'
import { Resend } from 'resend'
import { noStoreResponse } from '../middleware/auth'
import { renderBrandedEmail, renderPlainTextEmail } from '../utils/emailTemplates'

type Bindings = {
  DB: D1Database
  JWT_SECRET: string
  RESEND_API_KEY: string
  FRONTEND_URL: string
}

export const passwordResetRoutes = new Hono<{ Bindings: Bindings }>()
passwordResetRoutes.use('*', noStoreResponse)

const forgotPasswordSchema = z.object({
  email: z.string().email(),
})

const resetPasswordSchema = z.object({
  token: z.string(),
  password: z.string().min(8),
})

function isMissingPasswordResetColumn(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || '')
  return message.includes('no such column: token_hash') || message.includes('no such column: request_ip') || message.includes('no such column: user_agent')
}

function generateSecureResetToken() {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function hashResetToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const bytes = new Uint8Array(digest)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function findValidPasswordReset(db: D1Database, token: string) {
  const normalizedToken = token.trim()
  const tokenHash = await hashResetToken(normalizedToken)
  return db.prepare(
    `SELECT id, user_id, expires_at, used
     FROM password_resets
     WHERE used = 0
       AND (token_hash = ? OR (token_hash IS NULL AND token = ?))
     ORDER BY created_at DESC
     LIMIT 1`
  ).bind(tokenHash, normalizedToken).first() as Promise<any>
}

function buildPasswordResetHtml(firstName: string | null | undefined, resetUrl: string) {
  return renderBrandedEmail({
    title: 'Reset Your Password',
    eyebrow: 'Account Security',
    preheader: `Hi ${firstName || 'there'}, use this secure link to create a new password.`,
    bodyHtml: `
      <p style="margin:0 0 18px 0;font-size:16px;line-height:1.7;color:#d4d4d8;">We received a request to reset your RESILIENT account password.</p>
      <p style="margin:0;font-size:15px;line-height:1.7;color:#a1a1aa;">This link expires in 1 hour. If you did not request this, you can ignore this email.</p>
    `,
    button: { label: 'Reset Password', url: resetUrl },
  })
}

function buildPasswordResetText(firstName: string | null | undefined, resetUrl: string) {
  return renderPlainTextEmail('Reset Your Password', [
    `Hi ${firstName || 'there'},`,
    'We received a request to reset your password.',
    resetUrl,
    'This link will expire in 1 hour.',
    "If you did not request this, you can safely ignore this email.",
  ])
}

function buildFallbackPasswordResetHtml(firstName: string | null | undefined, resetUrl: string) {
  return buildPasswordResetHtml(firstName, resetUrl)
}

// POST /password-reset/forgot - Request password reset
passwordResetRoutes.post('/forgot', async (c) => {
  try {
    const body = await c.req.json()
    const validated = forgotPasswordSchema.parse(body)

    const user = await c.env.DB.prepare(
      'SELECT id, email, first_name FROM users WHERE email = ? AND deleted_at IS NULL'
    ).bind(validated.email).first() as any

    if (!user) {
      return c.json({
        success: true,
        message: 'If that email exists, a reset link has been sent.',
      })
    }

    const token = generateSecureResetToken()
    const tokenHash = await hashResetToken(token)
    const resetId = generateId('pr')
    const legacyTokenPlaceholder = `unused:${resetId}`
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    const requestIp = c.req.header('CF-Connecting-IP') || null
    const userAgent = c.req.header('User-Agent') || null

    try {
      await c.env.DB.prepare(
        'INSERT INTO password_resets (id, user_id, token, token_hash, expires_at, request_ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(resetId, user.id, legacyTokenPlaceholder, tokenHash, expiresAt, requestIp, userAgent).run()
    } catch (insertError) {
      if (!isMissingPasswordResetColumn(insertError)) {
        throw insertError
      }
      await c.env.DB.prepare(
        'INSERT INTO password_resets (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)'
      ).bind(generateId('pr'), user.id, token, expiresAt).run()
    }

    const resend = new Resend(c.env.RESEND_API_KEY)
    const resetUrl = `${c.env.FRONTEND_URL}/reset-password?token=${token}`

    try {
      await resend.emails.send({
        from: 'RESILIENT <noreply@example.com>',
        replyTo: 'noreply@example.com',
        to: user.email,
        subject: 'Reset Your Password - RESILIENT',
        text: buildPasswordResetText(user.first_name, resetUrl),
        html: buildPasswordResetHtml(user.first_name, resetUrl),
      })
    } catch (emailError) {
      console.error('Primary password reset email failed, retrying with fallback template:', emailError)
      await resend.emails.send({
        from: 'RESILIENT <noreply@example.com>',
        replyTo: 'noreply@example.com',
        to: user.email,
        subject: 'Reset Your Password - RESILIENT',
        text: buildPasswordResetText(user.first_name, resetUrl),
        html: buildFallbackPasswordResetHtml(user.first_name, resetUrl),
      })
    }

    return c.json({
      success: true,
      message: 'If that email exists, a reset link has been sent.',
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid email address' }, 400)
    }
    console.error('Forgot password error:', error)
    return c.json({ success: false, error: 'Failed to process request' }, 500)
  }
})

// GET /password-reset/verify/:token - Verify reset token
passwordResetRoutes.get('/verify/:token', async (c) => {
  try {
    const token = c.req.param('token')
    const reset = await findValidPasswordReset(c.env.DB, token)

    if (!reset) {
      return c.json({ success: false, error: 'Invalid or expired token' }, 400)
    }

    const now = new Date().toISOString()
    if (now > reset.expires_at) {
      return c.json({ success: false, error: 'Token has expired' }, 400)
    }

    return c.json({ success: true, message: 'Token is valid' })
  } catch (error) {
    console.error('Verify token error:', error)
    return c.json({ success: false, error: 'Failed to verify token' }, 500)
  }
})

// POST /password-reset/reset - Reset password with token
passwordResetRoutes.post('/reset', async (c) => {
  try {
    const body = await c.req.json()
    const validated = resetPasswordSchema.parse(body)

    const reset = await findValidPasswordReset(c.env.DB, validated.token)

    if (!reset) {
      return c.json({ success: false, error: 'Invalid or expired token' }, 400)
    }

    const now = new Date().toISOString()
    if (now > reset.expires_at) {
      return c.json({ success: false, error: 'Token has expired' }, 400)
    }

    const passwordHash = await hashPassword(validated.password)

    await c.env.DB.prepare(
      'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?'
    ).bind(passwordHash, now, reset.user_id).run()

    await c.env.DB.prepare(
      'UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0'
    ).bind(reset.user_id).run()

    await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(reset.user_id).run()

    return c.json({
      success: true,
      message: 'Password reset successfully',
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Reset password error:', error)
    return c.json({ success: false, error: 'Failed to reset password' }, 500)
  }
})
