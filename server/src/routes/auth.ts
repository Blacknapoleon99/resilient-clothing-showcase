import { Hono } from 'hono'
import { z } from 'zod'
import {
  generateId,
  generateCsrfToken,
  generateTwoFactorTempToken,
  hashPassword,
  verifyPassword,
  verifyToken,
} from '../utils/auth'
import {
  clearAuthCookies,
  createSession,
  findSessionByRefreshToken,
  getAccessCookie,
  getCsrfCookie,
  getRefreshCookie,
  setAuthCookies,
  setCsrfCookie,
} from '../utils/session'
import { buildUserPayload } from '../utils/userPayload'
import { createPersistedNativeSession, revokeSessionByRefreshToken } from '../utils/nativeAuth'
import { TwoFactorValidationError, validateTwoFactorLoginRequest } from '../utils/twoFactorAuth'

type Bindings = {
  DB: D1Database
  JWT_SECRET: string
  FRONTEND_URL: string
  API_URL?: string
}

export const authRoutes = new Hono<{ Bindings: Bindings }>()

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
})

const nativeRefreshSchema = z.object({
  refreshToken: z.string().trim().min(1),
})

const nativeLogoutSchema = z.object({
  refreshToken: z.string().trim().min(1).optional(),
})

const nativeTwoFactorSchema = z.object({
  tempToken: z.string().trim().min(1),
  code: z.string().trim().min(6).max(8),
})

function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

async function persistSession(
  c: any,
  user: { id: string; email: string; role: string },
  existingSessionId?: string,
) {
  const nextSession = await createSession(c.env.DB, c.env, user)

  if (existingSessionId) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(existingSessionId).run()
  }

  await c.env.DB.prepare(
    'INSERT INTO sessions (id, user_id, refresh_token, expires_at) VALUES (?, ?, ?, ?)'
  ).bind(generateId('session'), user.id, nextSession.refreshTokenHash, nextSession.expiresAt).run()

  setAuthCookies(c, c.env, nextSession.accessToken, nextSession.refreshToken, nextSession.csrfToken)

  return nextSession
}

async function resolveAccessTokenPayload(
  authHeader: string | undefined,
  cookieToken: string | undefined,
  secret: string,
  db: D1Database,
) {
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined
  const primaryToken = bearerToken || cookieToken

  if (!primaryToken) {
    throw new Error('Not authenticated')
  }

  try {
    const payload = await verifyToken(primaryToken, secret, 'access')
    const user = await db.prepare(
      `SELECT id, email, role, locked_until
       FROM users
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`
    ).bind(payload.userId).first() as { id: string; email: string; role: string; locked_until: string | null } | null

    if (!user) throw new Error('Not authenticated')
    if (user.locked_until && Date.now() < new Date(user.locked_until).getTime()) {
      throw new Error('Account locked')
    }

    return { userId: user.id, email: user.email, role: user.role }
  } catch {
    if (!cookieToken || !bearerToken || bearerToken === cookieToken) {
      throw new Error('Not authenticated')
    }

    const payload = await verifyToken(cookieToken, secret, 'access')
    return { userId: payload.userId, email: payload.email, role: payload.role }
  }
}

authRoutes.get('/csrf', async (c) => {
  const existing = getCsrfCookie(c)
  if (existing) {
    c.header('Cache-Control', 'no-store')
    return c.json({ success: true, data: { csrfToken: existing } })
  }

  const refreshCookie = getRefreshCookie(c)
  const accessCookie = getAccessCookie(c)
  if (!refreshCookie && !accessCookie) {
    return c.json({ success: true, data: { csrfToken: null } })
  }

  const csrfToken = generateCsrfToken()
  setCsrfCookie(c, c.env, csrfToken)
  c.header('Cache-Control', 'no-store')
  return c.json({ success: true, data: { csrfToken } })
})

authRoutes.post('/register', async (c) => {
  try {
    const validated = registerSchema.parse(await c.req.json())
    const email = normalizeEmail(validated.email)

    const existing = await c.env.DB.prepare(
      'SELECT id FROM users WHERE email = ? AND deleted_at IS NULL'
    ).bind(email).first()

    if (existing) {
      return c.json({ success: false, error: 'Email already registered' }, 400)
    }

    const userId = generateId('user')
    const passwordHash = await hashPassword(validated.password)
    await c.env.DB.prepare(
      `INSERT INTO users (id, email, password_hash, first_name, last_name, role)
       VALUES (?, ?, ?, ?, ?, 'customer')`
    ).bind(userId, email, passwordHash, validated.firstName || null, validated.lastName || null).run()

    await persistSession(c, { id: userId, email, role: 'customer' })

    return c.json({
      success: true,
      data: {
        user: {
          id: userId,
          email,
          firstName: validated.firstName || null,
          lastName: validated.lastName || null,
          role: 'customer',
          requiresTwoFactorSetup: false,
        },
        sessionEstablished: true,
      },
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Register error:', error)
    return c.json({ success: false, error: 'Registration failed' }, 500)
  }
})

authRoutes.post('/native/register', async (c) => {
  try {
    const validated = registerSchema.parse(await c.req.json())
    const email = normalizeEmail(validated.email)

    const existing = await c.env.DB.prepare(
      'SELECT id FROM users WHERE email = ? AND deleted_at IS NULL'
    ).bind(email).first()

    if (existing) {
      return c.json({ success: false, error: 'Email already registered' }, 400)
    }

    const userId = generateId('user')
    const passwordHash = await hashPassword(validated.password)
    await c.env.DB.prepare(
      `INSERT INTO users (id, email, password_hash, first_name, last_name, role)
       VALUES (?, ?, ?, ?, ?, 'customer')`
    ).bind(userId, email, passwordHash, validated.firstName || null, validated.lastName || null).run()

    const session = await createPersistedNativeSession(c.env.DB, c.env, {
      id: userId,
      email,
      role: 'customer',
    })

    return c.json({
      success: true,
      data: {
        user: buildUserPayload({
          id: userId,
          email,
          first_name: validated.firstName || null,
          last_name: validated.lastName || null,
          role: 'customer',
          totp_enabled: 0,
          sms_opt_in: 0,
          last_login_at: null,
          phone: null,
          birth_date: null,
          gender: null,
        }),
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        accessTokenExpiresAt: session.accessTokenExpiresAt,
        refreshTokenExpiresAt: session.refreshTokenExpiresAt,
      },
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Native register error:', error)
    return c.json({ success: false, error: 'Registration failed' }, 500)
  }
})

authRoutes.post('/login', async (c) => {
  try {
    const validated = loginSchema.parse(await c.req.json())
    const email = normalizeEmail(validated.email)

    const user = await c.env.DB.prepare(
      `SELECT id, email, password_hash, first_name, last_name, role, failed_login_attempts,
              locked_until, totp_enabled
       FROM users
       WHERE email = ? AND deleted_at IS NULL`
    ).bind(email).first() as any

    if (!user) {
      return c.json({ success: false, error: 'Invalid email or password' }, 401)
    }

    if (user.locked_until) {
      const lockExpiry = new Date(user.locked_until).getTime()
      const now = Date.now()
      if (now < lockExpiry) {
        const minutesLeft = Math.ceil((lockExpiry - now) / 60000)
        return c.json({
          success: false,
          error: `Account is temporarily locked. Try again in ${minutesLeft} minute${minutesLeft > 1 ? 's' : ''}.`,
        }, 423)
      }

      await c.env.DB.prepare(
        'UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?'
      ).bind(user.id).run()
    }

    const isValid = await verifyPassword(validated.password, user.password_hash)
    if (!isValid) {
      const newAttempts = (user.failed_login_attempts || 0) + 1
      const maxAttempts = 5
      const lockoutMinutes = 15

      if (newAttempts >= maxAttempts) {
        const lockUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000).toISOString()
        await c.env.DB.prepare(
          'UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?'
        ).bind(newAttempts, lockUntil, user.id).run()
        return c.json({
          success: false,
          error: `Too many failed attempts. Account locked for ${lockoutMinutes} minutes.`,
        }, 423)
      }

      await c.env.DB.prepare(
        'UPDATE users SET failed_login_attempts = ? WHERE id = ?'
      ).bind(newAttempts, user.id).run()

      const attemptsLeft = maxAttempts - newAttempts
      return c.json({
        success: false,
        error: `Invalid email or password. ${attemptsLeft} attempt${attemptsLeft > 1 ? 's' : ''} remaining.`,
      }, 401)
    }

    await c.env.DB.prepare(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = datetime(\'now\') WHERE id = ?'
    ).bind(user.id).run()

    if (user.totp_enabled) {
      const tempToken = await generateTwoFactorTempToken(user.id, user.email, user.role, c.env.JWT_SECRET)
      return c.json({
        success: true,
        requires2FA: true,
        data: {
          tempToken,
          expiresInSeconds: 300,
          message: 'Please enter your 2FA code to complete login',
        },
      })
    }

    await persistSession(c, { id: user.id, email: user.email, role: user.role })

    return c.json({
      success: true,
      data: {
        user: buildUserPayload(user),
        sessionEstablished: true,
      },
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Login error:', error)
    return c.json({ success: false, error: 'Login failed' }, 500)
  }
})

authRoutes.post('/native/login', async (c) => {
  try {
    const validated = loginSchema.parse(await c.req.json())
    const email = normalizeEmail(validated.email)

    const user = await c.env.DB.prepare(
      `SELECT id, email, password_hash, first_name, last_name, phone, birth_date, gender, sms_opt_in,
              role, failed_login_attempts, locked_until, last_login_at, totp_enabled
       FROM users
       WHERE email = ? AND deleted_at IS NULL`
    ).bind(email).first() as any

    if (!user) {
      return c.json({ success: false, error: 'Invalid email or password' }, 401)
    }

    if (user.locked_until) {
      const lockExpiry = new Date(user.locked_until).getTime()
      const now = Date.now()
      if (now < lockExpiry) {
        const minutesLeft = Math.ceil((lockExpiry - now) / 60000)
        return c.json({
          success: false,
          error: `Account is temporarily locked. Try again in ${minutesLeft} minute${minutesLeft > 1 ? 's' : ''}.`,
        }, 423)
      }

      await c.env.DB.prepare(
        'UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?'
      ).bind(user.id).run()
    }

    const isValid = await verifyPassword(validated.password, user.password_hash)
    if (!isValid) {
      const newAttempts = (user.failed_login_attempts || 0) + 1
      const maxAttempts = 5
      const lockoutMinutes = 15

      if (newAttempts >= maxAttempts) {
        const lockUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000).toISOString()
        await c.env.DB.prepare(
          'UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?'
        ).bind(newAttempts, lockUntil, user.id).run()
        return c.json({
          success: false,
          error: `Too many failed attempts. Account locked for ${lockoutMinutes} minutes.`,
        }, 423)
      }

      await c.env.DB.prepare(
        'UPDATE users SET failed_login_attempts = ? WHERE id = ?'
      ).bind(newAttempts, user.id).run()

      const attemptsLeft = maxAttempts - newAttempts
      return c.json({
        success: false,
        error: `Invalid email or password. ${attemptsLeft} attempt${attemptsLeft > 1 ? 's' : ''} remaining.`,
      }, 401)
    }

    await c.env.DB.prepare(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = datetime(\'now\') WHERE id = ?'
    ).bind(user.id).run()

    if (user.totp_enabled) {
      const tempToken = await generateTwoFactorTempToken(user.id, user.email, user.role, c.env.JWT_SECRET)
      return c.json({
        success: true,
        requires2FA: true,
        data: {
          tempToken,
          expiresInSeconds: 300,
          message: 'Please enter your 2FA code to complete login',
        },
      })
    }

    const session = await createPersistedNativeSession(c.env.DB, c.env, {
      id: user.id,
      email: user.email,
      role: user.role,
    })

    return c.json({
      success: true,
      data: {
        user: buildUserPayload({
          ...user,
          last_login_at: new Date().toISOString(),
        }),
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        accessTokenExpiresAt: session.accessTokenExpiresAt,
        refreshTokenExpiresAt: session.refreshTokenExpiresAt,
      },
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Native login error:', error)
    return c.json({ success: false, error: 'Login failed' }, 500)
  }
})

authRoutes.post('/refresh', async (c) => {
  try {
    const refreshCookie = getRefreshCookie(c)
    if (!refreshCookie) {
      clearAuthCookies(c, c.env)
      return c.json({ success: false, error: 'No refresh session found' }, 401)
    }

    const session = await findSessionByRefreshToken(c.env.DB, refreshCookie)
    if (!session || Date.now() >= new Date(session.expires_at).getTime()) {
      if (session?.id) {
        await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.id).run()
      }
      clearAuthCookies(c, c.env)
      return c.json({ success: false, error: 'Session expired' }, 401)
    }

    await verifyToken(refreshCookie, c.env.JWT_SECRET, 'refresh')

    const user = await c.env.DB.prepare(
      `SELECT id, email, first_name, last_name, role, phone, birth_date, gender, sms_opt_in, last_login_at, locked_until, totp_enabled
       FROM users
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`
    ).bind(session.user_id).first() as any

    if (!user) {
      await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.id).run()
      clearAuthCookies(c, c.env)
      return c.json({ success: false, error: 'User not found' }, 401)
    }

    if (user.locked_until && Date.now() < new Date(user.locked_until).getTime()) {
      clearAuthCookies(c, c.env)
      return c.json({ success: false, error: 'Account is temporarily locked' }, 423)
    }

    await persistSession(c, { id: user.id, email: user.email, role: user.role }, session.id)

    return c.json({
      success: true,
      data: {
        user: buildUserPayload(user),
        sessionEstablished: true,
      },
    })
  } catch (error) {
    console.error('Refresh session error:', error)
    clearAuthCookies(c, c.env)
    return c.json({ success: false, error: 'Failed to refresh session' }, 401)
  }
})

authRoutes.post('/native/refresh', async (c) => {
  try {
    const { refreshToken } = nativeRefreshSchema.parse(await c.req.json())
    const session = await findSessionByRefreshToken(c.env.DB, refreshToken)

    if (!session || Date.now() >= new Date(session.expires_at).getTime()) {
      if (session?.id) {
        await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.id).run()
      }
      return c.json({ success: false, error: 'Session expired' }, 401)
    }

    await verifyToken(refreshToken, c.env.JWT_SECRET, 'refresh')

    const user = await c.env.DB.prepare(
      `SELECT id, email, first_name, last_name, role, phone, birth_date, gender, sms_opt_in, last_login_at, locked_until, totp_enabled
       FROM users
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`
    ).bind(session.user_id).first() as any

    if (!user) {
      await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.id).run()
      return c.json({ success: false, error: 'User not found' }, 401)
    }

    if (user.locked_until && Date.now() < new Date(user.locked_until).getTime()) {
      return c.json({ success: false, error: 'Account is temporarily locked' }, 423)
    }

    const nextSession = await createPersistedNativeSession(c.env.DB, c.env, {
      id: user.id,
      email: user.email,
      role: user.role,
    }, session.id)

    return c.json({
      success: true,
      data: {
        user: buildUserPayload(user),
        accessToken: nextSession.accessToken,
        refreshToken: nextSession.refreshToken,
        accessTokenExpiresAt: nextSession.accessTokenExpiresAt,
        refreshTokenExpiresAt: nextSession.refreshTokenExpiresAt,
      },
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Native refresh session error:', error)
    return c.json({ success: false, error: 'Failed to refresh session' }, 401)
  }
})

authRoutes.post('/logout', async (c) => {
  try {
    const refreshCookie = getRefreshCookie(c)
    if (refreshCookie) {
      const session = await findSessionByRefreshToken(c.env.DB, refreshCookie)
      if (session?.id) {
        await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.id).run()
      }
    }
  } catch (error) {
    console.error('Logout error:', error)
  }

  clearAuthCookies(c, c.env)
  return c.json({ success: true, message: 'Logged out successfully' })
})

authRoutes.post('/native/logout', async (c) => {
  try {
    const { refreshToken } = nativeLogoutSchema.parse(await c.req.json())
    await revokeSessionByRefreshToken(c.env.DB, refreshToken)
  } catch (error: any) {
    if (!(error instanceof z.ZodError)) {
      console.error('Native logout error:', error)
    }
  }

  return c.json({ success: true, message: 'Logged out successfully' })
})

authRoutes.post('/native/2fa/validate', async (c) => {
  try {
    const { tempToken, code } = nativeTwoFactorSchema.parse(await c.req.json())
    const user = await validateTwoFactorLoginRequest(c.env.DB, c.env.JWT_SECRET, tempToken, code)

    await c.env.DB.prepare(
      "UPDATE users SET last_login_at = datetime('now'), failed_login_attempts = 0, locked_until = NULL WHERE id = ?"
    ).bind(user.id).run()

    const session = await createPersistedNativeSession(c.env.DB, c.env, {
      id: user.id,
      email: user.email,
      role: user.role,
    })

    return c.json({
      success: true,
      data: {
        user: buildUserPayload({
          ...user,
          last_login_at: new Date().toISOString(),
        }),
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        accessTokenExpiresAt: session.accessTokenExpiresAt,
        refreshTokenExpiresAt: session.refreshTokenExpiresAt,
      },
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    if (error instanceof TwoFactorValidationError) {
      const status = error.status === 400 ? 400 : 401
      return c.json({ success: false, error: error.message }, status)
    }
    console.error('Native 2FA validation error:', error)
    return c.json({ success: false, error: 'Failed to validate 2FA' }, 500)
  }
})

authRoutes.get('/me', async (c) => {
  try {
    const payload = await resolveAccessTokenPayload(
      c.req.header('Authorization'),
      getAccessCookie(c),
      c.env.JWT_SECRET,
      c.env.DB,
    )

    const user = await c.env.DB.prepare(
      `SELECT id, email, first_name, last_name, role, phone, birth_date, gender, sms_opt_in, last_login_at, totp_enabled
       FROM users
       WHERE id = ? AND deleted_at IS NULL`
    ).bind(payload.userId).first() as any

    if (!user) {
      return c.json({ success: false, error: 'User not found' }, 404)
    }

    return c.json({ success: true, data: buildUserPayload(user) })
  } catch {
    return c.json({ success: false, error: 'Authentication failed' }, 401)
  }
})

authRoutes.put('/profile', async (c) => {
  try {
    const payload = await resolveAccessTokenPayload(
      c.req.header('Authorization'),
      getAccessCookie(c),
      c.env.JWT_SECRET,
      c.env.DB,
    )

    const body = await c.req.json()
    const { firstName, lastName, email, phone, birthDate, gender, smsOptIn } = body
    const updates: string[] = []
    const params: any[] = []

    if (firstName !== undefined) {
      updates.push('first_name = ?')
      params.push(firstName)
    }
    if (lastName !== undefined) {
      updates.push('last_name = ?')
      params.push(lastName)
    }
    if (email) {
      const normalizedEmail = normalizeEmail(email)
      const existing = await c.env.DB.prepare(
        'SELECT id FROM users WHERE email = ? AND id != ? AND deleted_at IS NULL'
      ).bind(normalizedEmail, payload.userId).first()

      if (existing) {
        return c.json({ success: false, error: 'Email already in use' }, 400)
      }

      updates.push('email = ?')
      params.push(normalizedEmail)
    }
    if (phone !== undefined) {
      updates.push('phone = ?')
      params.push(phone)
    }
    if (birthDate !== undefined) {
      updates.push('birth_date = ?')
      params.push(birthDate)
    }
    if (gender !== undefined) {
      updates.push('gender = ?')
      params.push(gender)
    }
    if (smsOptIn !== undefined) {
      updates.push('sms_opt_in = ?')
      params.push(smsOptIn ? 1 : 0)
    }

    if (updates.length === 0) {
      return c.json({ success: false, error: 'No fields to update' }, 400)
    }

    updates.push("updated_at = datetime('now')")
    params.push(payload.userId)

    await c.env.DB.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run()

    const updatedUser = await c.env.DB.prepare(
      `SELECT id, email, first_name, last_name, role, phone, birth_date, gender, sms_opt_in, last_login_at, totp_enabled
       FROM users
       WHERE id = ?`
    ).bind(payload.userId).first() as any

    return c.json({ success: true, data: buildUserPayload(updatedUser) })
  } catch (error) {
    console.error('Update profile error:', error)
    return c.json({ success: false, error: 'Failed to update profile' }, 500)
  }
})

authRoutes.put('/password', async (c) => {
  try {
    const payload = await resolveAccessTokenPayload(
      c.req.header('Authorization'),
      getAccessCookie(c),
      c.env.JWT_SECRET,
      c.env.DB,
    )

    const body = await c.req.json()
    const { currentPassword, newPassword } = body

    if (!currentPassword || !newPassword) {
      return c.json({ success: false, error: 'Current and new password required' }, 400)
    }
    if (newPassword.length < 8) {
      return c.json({ success: false, error: 'New password must be at least 8 characters' }, 400)
    }

    const user = await c.env.DB.prepare(
      'SELECT id, password_hash FROM users WHERE id = ? AND deleted_at IS NULL'
    ).bind(payload.userId).first() as any

    if (!user) {
      return c.json({ success: false, error: 'User not found' }, 404)
    }

    const isValid = await verifyPassword(currentPassword, user.password_hash)
    if (!isValid) {
      return c.json({ success: false, error: 'Current password is incorrect' }, 400)
    }

    const newHash = await hashPassword(newPassword)
    await c.env.DB.prepare(
      "UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?"
    ).bind(newHash, payload.userId).run()

    await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(payload.userId).run()
    clearAuthCookies(c, c.env)

    return c.json({ success: true, message: 'Password changed successfully' })
  } catch (error) {
    console.error('Change password error:', error)
    return c.json({ success: false, error: 'Failed to change password' }, 500)
  }
})
