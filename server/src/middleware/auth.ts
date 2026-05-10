import type { MiddlewareHandler } from 'hono'
import { getCookie } from 'hono/cookie'
import { verifyToken } from '../utils/auth'
import type { AppEnv, AppUser } from '../types/app'

// Extend context with user info
export type AuthContext = {
  user: AppUser
}

function setPrivateNoStoreHeaders(c: any) {
  c.header('Cache-Control', 'private, no-store, max-age=0, must-revalidate')
  c.header('Pragma', 'no-cache')
  c.header('Vary', 'Cookie, Authorization')
}

export const noStoreResponse: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next()
  setPrivateNoStoreHeaders(c)
}

// Verify JWT and attach user to context
export const authenticate: MiddlewareHandler<AppEnv> = async (c, next) => {
  try {
    // Prefer bearer token, but gracefully fall back to cookie when an invalid header is sent.
    const authHeader = c.req.header('Authorization')
    const bearerToken = authHeader?.replace('Bearer ', '')?.trim()
    const cookieToken = getCookie(c, 'access_token')
    const token = bearerToken || cookieToken

    if (!token) {
      setPrivateNoStoreHeaders(c)
      return c.json({ success: false, error: 'No token provided' }, 401)
    }

    let payload: any
    try {
      payload = await verifyToken(token, c.env.JWT_SECRET, 'access')
    } catch {
      if (!bearerToken || !cookieToken || bearerToken === cookieToken) {
        throw new Error('Invalid token')
      }
      payload = await verifyToken(cookieToken, c.env.JWT_SECRET, 'access')
    }
    
    const dbUser = await c.env.DB.prepare(
      `SELECT id, email, role, locked_until, totp_enabled
       FROM users
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`
    ).bind(payload.userId).first() as { id: string; email: string; role: string; locked_until: string | null; totp_enabled?: number } | null

    if (!dbUser) {
      setPrivateNoStoreHeaders(c)
      return c.json({ success: false, error: 'Invalid or expired token' }, 401)
    }

    if (dbUser.locked_until && Date.now() < new Date(dbUser.locked_until).getTime()) {
      setPrivateNoStoreHeaders(c)
      return c.json({ success: false, error: 'Account is temporarily locked' }, 423)
    }

    // Attach user to context from current DB state (not stale token claims)
    c.set('user', {
      userId: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      totpEnabled: Boolean(dbUser.totp_enabled),
    })

    await next()
  } catch (error) {
    setPrivateNoStoreHeaders(c)
    return c.json({ success: false, error: 'Invalid or expired token' }, 401)
  }
}

// Require specific role
export function requireRole(...allowedRoles: string[]) {
  const middleware: MiddlewareHandler<AppEnv> = async (c, next) => {
    const user = c.get('user') as AuthContext['user']

    if (!user) {
      setPrivateNoStoreHeaders(c)
      return c.json({ success: false, error: 'Authentication required' }, 401)
    }

    if (!allowedRoles.includes(user.role)) {
      setPrivateNoStoreHeaders(c)
      return c.json({ 
        success: false, 
        error: 'Insufficient permissions',
        required: allowedRoles,
        current: user.role
      }, 403)
    }

    if (user.role === 'manager' || user.role === 'super_admin') {
      setPrivateNoStoreHeaders(c)
    }

    await next()
  }
  return middleware
}

// Middleware shortcuts
export const requireAuth = authenticate
export const requireCustomer: [MiddlewareHandler<AppEnv>, MiddlewareHandler<AppEnv>] = [
  authenticate,
  requireRole('customer', 'manager', 'super_admin'),
]
export const requireManager: [MiddlewareHandler<AppEnv>, MiddlewareHandler<AppEnv>] = [
  authenticate,
  requireRole('manager', 'super_admin'),
]
export const requireSuperAdmin: [MiddlewareHandler<AppEnv>, MiddlewareHandler<AppEnv>] = [
  authenticate,
  requireRole('super_admin'),
]
