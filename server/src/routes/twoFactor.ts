import { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import QRCode from 'qrcode'
import { noStoreResponse } from '../middleware/auth'
import { verifyToken } from '../utils/auth'
import { setAuthCookies } from '../utils/session'
import { buildUserPayload } from '../utils/userPayload'
import {
    generateSecret,
    validateTwoFactorLoginRequest,
    verifyTOTP,
    TwoFactorValidationError,
} from '../utils/twoFactorAuth'
import { createPersistedNativeSession } from '../utils/nativeAuth'

type Bindings = {
    DB: D1Database
    JWT_SECRET: string
    FRONTEND_URL: string
    API_URL?: string
}

export const twoFactorRoutes = new Hono<{ Bindings: Bindings }>()

twoFactorRoutes.use('*', noStoreResponse)

// Middleware to get authenticated user
async function getAuthUser(c: any) {
    const authHeader = c.req.header('Authorization')
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
    const cookieToken = getCookie(c, 'access_token') || null
    const token = bearerToken || cookieToken
    if (!token) return null

    try {
        let payload: any
        try {
            payload = await verifyToken(token, c.env.JWT_SECRET, 'access')
        } catch {
            if (!bearerToken || !cookieToken || bearerToken === cookieToken) {
                throw new Error('Invalid token')
            }
            payload = await verifyToken(cookieToken, c.env.JWT_SECRET, 'access')
        }
        const user = await c.env.DB.prepare(
            'SELECT id, email, role, totp_secret, totp_enabled FROM users WHERE id = ? AND deleted_at IS NULL'
        ).bind(payload.userId).first()
        return user
    } catch {
        return null
    }
}

// POST /auth/2fa/setup - Generate new TOTP secret and QR code
twoFactorRoutes.post('/setup', async (c) => {
    const user = await getAuthUser(c) as any
    if (!user) {
        return c.json({ success: false, error: 'Not authenticated' }, 401)
    }

    // Only admins can enable 2FA
    if (user.role !== 'manager' && user.role !== 'super_admin') {
        return c.json({ success: false, error: '2FA is only available for admin accounts' }, 403)
    }

    // Generate new secret
    const secret = generateSecret()

    // Create otpauth URL for QR code
    const appName = 'Resilient Clothing'
    const otpauthUrl = `otpauth://totp/${encodeURIComponent(appName)}:${encodeURIComponent(user.email)}?secret=${secret}&issuer=${encodeURIComponent(appName)}&digits=6&period=30`

    // Generate QR code as SVG data URL so it works in Workers without a canvas.
    const qrCodeSvg = await QRCode.toString(otpauthUrl, { type: 'svg' })
    const qrCodeDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrCodeSvg)}`

    // Store secret temporarily (not enabled yet until verified)
    await c.env.DB.prepare(
        'UPDATE users SET totp_secret = ? WHERE id = ?'
    ).bind(secret, user.id).run()

    return c.json({
        success: true,
        data: {
            secret,
            qrCode: qrCodeDataUrl,
            message: 'Scan the QR code with your authenticator app, then verify with a code'
        }
    })
})

// POST /auth/2fa/verify - Verify TOTP code and enable 2FA
twoFactorRoutes.post('/verify', async (c) => {
    const user = await getAuthUser(c) as any
    if (!user) {
        return c.json({ success: false, error: 'Not authenticated' }, 401)
    }

    if (!user.totp_secret) {
        return c.json({ success: false, error: 'Please set up 2FA first' }, 400)
    }

    const body = await c.req.json()
    const { code } = body

    if (!code || typeof code !== 'string') {
        return c.json({ success: false, error: 'Verification code required' }, 400)
    }

    // Verify the code
    const isValid = await verifyTOTP(user.totp_secret, code)

    if (!isValid) {
        return c.json({ success: false, error: 'Invalid verification code' }, 400)
    }

    // Enable 2FA
    await c.env.DB.prepare(
        'UPDATE users SET totp_enabled = 1 WHERE id = ?'
    ).bind(user.id).run()

    return c.json({
        success: true,
        message: '2FA has been enabled successfully'
    })
})

// POST /auth/2fa/disable - Disable 2FA (requires current password)
twoFactorRoutes.post('/disable', async (c) => {
    const user = await getAuthUser(c) as any
    if (!user) {
        return c.json({ success: false, error: 'Not authenticated' }, 401)
    }

    const body = await c.req.json()
    const { password, code } = body

    // Get user with password hash
    const fullUser = await c.env.DB.prepare(
        'SELECT password_hash FROM users WHERE id = ?'
    ).bind(user.id).first() as any

    // Verify password
    const { verifyPassword } = await import('../utils/auth')
    const isPasswordValid = await verifyPassword(password, fullUser.password_hash)
    if (!isPasswordValid) {
        return c.json({ success: false, error: 'Invalid password' }, 400)
    }

    // If 2FA is enabled, also require a valid code to disable
    if (user.totp_enabled && user.totp_secret) {
        const isCodeValid = await verifyTOTP(user.totp_secret, code)
        if (!isCodeValid) {
            return c.json({ success: false, error: 'Invalid 2FA code' }, 400)
        }
    }

    // Disable 2FA
    await c.env.DB.prepare(
        'UPDATE users SET totp_enabled = 0, totp_secret = NULL WHERE id = ?'
    ).bind(user.id).run()

    return c.json({
        success: true,
        message: '2FA has been disabled'
    })
})

// GET /auth/2fa/status - Check if 2FA is enabled
twoFactorRoutes.get('/status', async (c) => {
    const user = await getAuthUser(c) as any
    if (!user) {
        return c.json({ success: false, error: 'Not authenticated' }, 401)
    }

    return c.json({
        success: true,
        data: {
            enabled: Boolean(user.totp_enabled),
            available: user.role === 'manager' || user.role === 'super_admin'
        }
    })
})

// POST /auth/2fa/validate - Validate 2FA code during login
twoFactorRoutes.post('/validate', async (c) => {
    try {
        const body = await c.req.json()
        const { tempToken, code } = body

        if (!tempToken || !code) {
            return c.json({ success: false, error: 'Token and code required' }, 400)
        }

        const user = await validateTwoFactorLoginRequest(c.env.DB, c.env.JWT_SECRET, tempToken, code)

        const nextSession = await createPersistedNativeSession(c.env.DB, c.env, {
            id: user.id,
            email: user.email,
            role: user.role,
        })

        const csrfToken = crypto.randomUUID().replace(/-/g, '')
        setAuthCookies(c, c.env, nextSession.accessToken, nextSession.refreshToken, csrfToken)

        await c.env.DB.prepare(
            "UPDATE users SET last_login_at = datetime('now'), failed_login_attempts = 0, locked_until = NULL WHERE id = ?"
        ).bind(user.id).run()

        return c.json({
            success: true,
            data: {
                user: buildUserPayload({
                    ...user,
                    last_login_at: new Date().toISOString(),
                }),
                sessionEstablished: true,
            }
        })
    } catch (error) {
        if (error instanceof TwoFactorValidationError) {
            const status = error.status === 400 ? 400 : 401
            return c.json({ success: false, error: error.message }, status)
        }

        console.error('2FA validate error:', error)
        return c.json({ success: false, error: 'Failed to validate 2FA' }, 500)
    }
})
