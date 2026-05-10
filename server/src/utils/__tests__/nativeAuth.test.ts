import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPersistedNativeSession, revokeSessionByRefreshToken } from '../nativeAuth'

const { createSessionMock, findSessionByRefreshTokenMock } = vi.hoisted(() => ({
  createSessionMock: vi.fn(),
  findSessionByRefreshTokenMock: vi.fn(),
}))

vi.mock('../session', () => ({
  ACCESS_TOKEN_MAX_AGE_SECONDS: 900,
  REFRESH_TOKEN_MAX_AGE_SECONDS: 2592000,
  createSession: createSessionMock,
  findSessionByRefreshToken: findSessionByRefreshTokenMock,
}))

function createMockDb() {
  const calls: Array<{ sql: string; params: unknown[] }> = []

  return {
    calls,
    prepare(sql: string) {
      return {
        bind(...params: unknown[]) {
          return {
            async run() {
              calls.push({ sql, params })
              return { success: true }
            },
          }
        },
      }
    },
  } as unknown as D1Database & { calls: Array<{ sql: string; params: unknown[] }> }
}

describe('native auth helpers', () => {
  beforeEach(() => {
    createSessionMock.mockReset()
    findSessionByRefreshTokenMock.mockReset()
  })

  it('creates and persists a native session', async () => {
    createSessionMock.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      refreshTokenHash: 'refresh-token-hash',
      csrfToken: 'csrf-token',
      expiresAt: '2030-01-01T00:00:00.000Z',
    })

    const db = createMockDb()
    const result = await createPersistedNativeSession(db, { JWT_SECRET: 'secret' }, {
      id: 'user_1',
      email: 'hello@example.com',
      role: 'customer',
    })

    expect(result.accessToken).toBe('access-token')
    expect(result.refreshToken).toBe('refresh-token')
    expect(result.sessionId).toMatch(/^session-/)
    expect(db.calls).toHaveLength(1)
    expect(db.calls[0]?.sql).toContain('INSERT INTO sessions')
    expect(db.calls[0]?.params[1]).toBe('user_1')
    expect(db.calls[0]?.params[2]).toBe('refresh-token-hash')
  })

  it('rotates an existing native session when a session id is provided', async () => {
    createSessionMock.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      refreshTokenHash: 'refresh-token-hash',
      csrfToken: 'csrf-token',
      expiresAt: '2030-01-01T00:00:00.000Z',
    })

    const db = createMockDb()
    await createPersistedNativeSession(db, { JWT_SECRET: 'secret' }, {
      id: 'user_1',
      email: 'hello@example.com',
      role: 'customer',
    }, 'session_existing')

    expect(db.calls).toHaveLength(2)
    expect(db.calls[0]?.sql).toContain('DELETE FROM sessions')
    expect(db.calls[0]?.params).toEqual(['session_existing'])
    expect(db.calls[1]?.sql).toContain('INSERT INTO sessions')
  })

  it('revokes a persisted session by refresh token', async () => {
    findSessionByRefreshTokenMock.mockResolvedValue({
      id: 'session_1',
      user_id: 'user_1',
      refresh_token: 'hash',
      expires_at: '2030-01-01T00:00:00.000Z',
    })

    const db = createMockDb()
    const session = await revokeSessionByRefreshToken(db, 'refresh-token')

    expect(session?.id).toBe('session_1')
    expect(db.calls).toHaveLength(1)
    expect(db.calls[0]?.sql).toContain('DELETE FROM sessions')
    expect(db.calls[0]?.params).toEqual(['session_1'])
  })
})
