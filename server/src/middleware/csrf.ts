import { getCookie } from 'hono/cookie'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../types/app'
import { CSRF_COOKIE_NAME } from '../utils/session'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function normalizeOrigin(value?: string | null) {
  if (!value) return null
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

export const csrfProtection: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (SAFE_METHODS.has(c.req.method.toUpperCase())) {
    await next()
    return
  }

  const accessToken = getCookie(c, 'access_token')
  const refreshToken = getCookie(c, 'refresh_token')
  if (!accessToken && !refreshToken) {
    await next()
    return
  }

  const origin = normalizeOrigin(c.req.header('Origin'))
  const requestOrigin = normalizeOrigin(c.req.url)
  const frontendOrigin = normalizeOrigin(c.env.FRONTEND_URL)
  const apiOrigin = normalizeOrigin(c.env.API_URL)
  const allowedOrigins = new Set([frontendOrigin, apiOrigin, requestOrigin].filter(Boolean))

  if (!origin || !allowedOrigins.has(origin)) {
    return c.json({ success: false, error: 'Invalid request origin' }, 403)
  }

  const csrfCookie = getCookie(c, CSRF_COOKIE_NAME)?.trim()
  const csrfHeader = c.req.header('X-CSRF-Token')?.trim()

  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    return c.json({ success: false, error: 'Invalid CSRF token' }, 403)
  }

  await next()
}
