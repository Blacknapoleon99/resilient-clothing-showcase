import type { AppBindings } from '../types/app'
import { generateId } from './auth'
import {
  ACCESS_TOKEN_MAX_AGE_SECONDS,
  REFRESH_TOKEN_MAX_AGE_SECONDS,
  createSession,
  findSessionByRefreshToken,
} from './session'

type SessionUser = {
  id: string
  email: string
  role: string
}

export type NativeSessionResult = {
  accessToken: string
  refreshToken: string
  accessTokenExpiresAt: string
  refreshTokenExpiresAt: string
  sessionId: string
}

function getExpiryIso(maxAgeSeconds: number) {
  return new Date(Date.now() + maxAgeSeconds * 1000).toISOString()
}

export async function createPersistedNativeSession(
  db: D1Database,
  env: Pick<AppBindings, 'JWT_SECRET'>,
  user: SessionUser,
  existingSessionId?: string,
): Promise<NativeSessionResult> {
  const nextSession = await createSession(db, env, user)

  if (existingSessionId) {
    await db.prepare('DELETE FROM sessions WHERE id = ?').bind(existingSessionId).run()
  }

  const sessionId = generateId('session')
  await db.prepare(
    'INSERT INTO sessions (id, user_id, refresh_token, expires_at) VALUES (?, ?, ?, ?)'
  ).bind(sessionId, user.id, nextSession.refreshTokenHash, nextSession.expiresAt).run()

  return {
    sessionId,
    accessToken: nextSession.accessToken,
    refreshToken: nextSession.refreshToken,
    accessTokenExpiresAt: getExpiryIso(ACCESS_TOKEN_MAX_AGE_SECONDS),
    refreshTokenExpiresAt: getExpiryIso(REFRESH_TOKEN_MAX_AGE_SECONDS),
  }
}

export async function revokeSessionByRefreshToken(db: D1Database, refreshToken?: string | null) {
  if (!refreshToken) {
    return null
  }

  const session = await findSessionByRefreshToken(db, refreshToken)
  if (session?.id) {
    await db.prepare('DELETE FROM sessions WHERE id = ?').bind(session.id).run()
  }

  return session
}
