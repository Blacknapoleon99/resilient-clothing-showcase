import { getCookie, setCookie } from 'hono/cookie'
import type { AppBindings } from '../types/app'
import { generateAccessToken, generateCsrfToken, generateRefreshToken } from './auth'

export const ACCESS_COOKIE_NAME = 'access_token'
export const REFRESH_COOKIE_NAME = 'refresh_token'
export const CSRF_COOKIE_NAME = 'csrf_token'

export const ACCESS_TOKEN_MAX_AGE_SECONDS = 15 * 60
export const REFRESH_TOKEN_MAX_AGE_SECONDS = 30 * 24 * 60 * 60

function safeUrl(value?: string | null) {
  if (!value) return null
  try {
    return new URL(value)
  } catch {
    return null
  }
}

function getSiteKey(hostname: string) {
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return hostname
  }

  const parts = hostname.split('.').filter(Boolean)
  if (parts.length <= 2) {
    return hostname
  }

  return parts.slice(-2).join('.')
}

function shouldUseCrossSiteCookies(frontendUrl: string | undefined, requestUrl: string, apiUrl?: string) {
  const frontend = safeUrl(frontendUrl)
  const request = safeUrl(apiUrl || requestUrl)

  if (!frontend || !request) {
    return requestUrl.startsWith('https://')
  }

  return getSiteKey(frontend.hostname) !== getSiteKey(request.hostname)
}

function buildCookieOptions(
  frontendUrl: string | undefined,
  requestUrl: string,
  apiUrl: string | undefined,
  maxAge: number,
  httpOnly: boolean,
) {
  const isHttps = requestUrl.startsWith('https://')
  const crossSite = shouldUseCrossSiteCookies(frontendUrl, requestUrl, apiUrl)

  return {
    httpOnly,
    secure: isHttps,
    sameSite: crossSite ? ('None' as const) : ('Lax' as const),
    maxAge,
    path: '/',
  }
}

export function getAccessCookieOptions(env: Pick<AppBindings, 'FRONTEND_URL' | 'API_URL'>, requestUrl: string) {
  return buildCookieOptions(env.FRONTEND_URL, requestUrl, env.API_URL, ACCESS_TOKEN_MAX_AGE_SECONDS, true)
}

export function getRefreshCookieOptions(env: Pick<AppBindings, 'FRONTEND_URL' | 'API_URL'>, requestUrl: string) {
  return buildCookieOptions(env.FRONTEND_URL, requestUrl, env.API_URL, REFRESH_TOKEN_MAX_AGE_SECONDS, true)
}

export function getCsrfCookieOptions(env: Pick<AppBindings, 'FRONTEND_URL' | 'API_URL'>, requestUrl: string) {
  return buildCookieOptions(env.FRONTEND_URL, requestUrl, env.API_URL, REFRESH_TOKEN_MAX_AGE_SECONDS, false)
}

export function getRefreshCookie(c: { req: { header(name: string): string | undefined } }) {
  return getCookie(c as any, REFRESH_COOKIE_NAME)
}

export function getAccessCookie(c: { req: { header(name: string): string | undefined } }) {
  return getCookie(c as any, ACCESS_COOKIE_NAME)
}

export function getCsrfCookie(c: { req: { header(name: string): string | undefined } }) {
  return getCookie(c as any, CSRF_COOKIE_NAME)
}

export function setAuthCookies(
  c: { req: { url: string }; header(name: string, value: string): void },
  env: Pick<AppBindings, 'FRONTEND_URL' | 'API_URL'>,
  accessToken: string,
  refreshToken: string,
  csrfToken: string,
) {
  setCookie(c as any, ACCESS_COOKIE_NAME, accessToken, getAccessCookieOptions(env, c.req.url))
  setCookie(c as any, REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions(env, c.req.url))
  setCsrfCookie(c, env, csrfToken)
}

export function setCsrfCookie(
  c: { req: { url: string }; header(name: string, value: string): void },
  env: Pick<AppBindings, 'FRONTEND_URL' | 'API_URL'>,
  csrfToken: string,
) {
  setCookie(c as any, CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions(env, c.req.url))
}

export function clearAuthCookies(
  c: { req: { url: string }; header(name: string, value: string): void },
  env: Pick<AppBindings, 'FRONTEND_URL' | 'API_URL'>,
) {
  setCookie(c as any, ACCESS_COOKIE_NAME, '', { ...getAccessCookieOptions(env, c.req.url), maxAge: 0 })
  setCookie(c as any, REFRESH_COOKIE_NAME, '', { ...getRefreshCookieOptions(env, c.req.url), maxAge: 0 })
  setCookie(c as any, CSRF_COOKIE_NAME, '', { ...getCsrfCookieOptions(env, c.req.url), maxAge: 0 })
}

export async function hashSessionToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const bytes = new Uint8Array(digest)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function createSession(
  db: D1Database,
  env: Pick<AppBindings, 'JWT_SECRET'>,
  user: { id: string; email: string; role: string },
) {
  const accessToken = await generateAccessToken(user.id, user.email, user.role, env.JWT_SECRET)
  const refreshToken = await generateRefreshToken(user.id, env.JWT_SECRET)
  const csrfToken = generateCsrfToken()
  const refreshTokenHash = await hashSessionToken(refreshToken)

  return {
    accessToken,
    refreshToken,
    refreshTokenHash,
    csrfToken,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_SECONDS * 1000).toISOString(),
  }
}

export async function findSessionByRefreshToken(db: D1Database, refreshToken: string) {
  const refreshTokenHash = await hashSessionToken(refreshToken)
  return db.prepare(
    `SELECT id, user_id, refresh_token, expires_at
     FROM sessions
     WHERE refresh_token = ? OR refresh_token = ?
     ORDER BY created_at DESC
     LIMIT 1`
  ).bind(refreshTokenHash, refreshToken).first() as Promise<{
    id: string
    user_id: string
    refresh_token: string
    expires_at: string
  } | null>
}
