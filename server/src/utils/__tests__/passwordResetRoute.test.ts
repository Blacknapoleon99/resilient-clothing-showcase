import { Hono } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const sendMock = vi.hoisted(() => vi.fn().mockResolvedValue({}))

vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: {
      send: sendMock,
    },
  })),
}))

vi.mock('../auth', async () => {
  const actual = await vi.importActual<typeof import('../auth')>('../auth')
  return {
    ...actual,
    generateId: vi.fn((prefix = '') => `${prefix || 'id'}-mock`),
    hashPassword: vi.fn(async () => 'hashed-password'),
  }
})

import { passwordResetRoutes } from '../../routes/password-reset'

type QueryResult = {
  first?: any
  run?: any
  all?: any
}

function createMockDb(queryMap: Record<string, QueryResult>) {
  const calls: Array<{ sql: string; params: unknown[]; kind: string }> = []

  const normalize = (value: string) => value.replace(/\s+/g, ' ').trim()

  const findResult = (sql: string) => {
    const exact = queryMap[sql] ?? queryMap[normalize(sql)]
    if (exact) return exact

    const normalizedSql = normalize(sql)
    const matchingEntry = Object.entries(queryMap).find(([key]) => {
      const normalizedKey = normalize(key)
      return normalizedSql.includes(normalizedKey) || normalizedKey.includes(normalizedSql)
    })
    return matchingEntry?.[1]
  }

  return {
    calls,
    prepare(sql: string) {
      return {
        bind(...params: unknown[]) {
          return {
            async first() {
              calls.push({ sql, params, kind: 'first' })
              return findResult(sql)?.first ?? null
            },
            async run() {
              calls.push({ sql, params, kind: 'run' })
              return findResult(sql)?.run ?? { success: true }
            },
            async all() {
              calls.push({ sql, params, kind: 'all' })
              return findResult(sql)?.all ?? { results: [] }
            },
          }
        },
      }
    },
  } as unknown as D1Database & { calls: Array<{ sql: string; params: unknown[]; kind: string }> }
}

function buildApp() {
  const app = new Hono<{
    Bindings: {
      DB: D1Database
      JWT_SECRET: string
      RESEND_API_KEY: string
      FRONTEND_URL: string
    }
  }>()

  app.route('/password-reset', passwordResetRoutes)
  return app
}

describe('password reset routes', () => {
  beforeEach(() => {
    sendMock.mockClear()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('issues a reset email and stores a token', async () => {
    const db = createMockDb({
      'SELECT id, email, first_name FROM users WHERE email = ? AND deleted_at IS NULL': {
        first: {
          id: 'user_1',
          email: 'test@example.com',
          first_name: 'Test',
        },
      },
      'INSERT INTO password_resets (id, user_id, token, token_hash, expires_at, request_ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)': {
        run: { success: true },
      },
    })

    const app = buildApp()
    const response = await app.request('/password-reset/forgot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ email: 'test@example.com' }),
    }, {
      DB: db,
      JWT_SECRET: 'secret',
      RESEND_API_KEY: 'resend-key',
      FRONTEND_URL: 'https://example.com',
    } as any)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('private')
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(sendMock).toHaveBeenCalledTimes(1)
    expect(sendMock.mock.calls[0]?.[0]?.to).toBe('test@example.com')
    expect(sendMock.mock.calls[0]?.[0]?.html).toContain('/reset-password?token=')
    const insertCall = db.calls.find((call) => call.sql.includes('INSERT INTO password_resets'))
    const emailedToken = String(sendMock.mock.calls[0]?.[0]?.html).match(/token=([a-f0-9]+)/)?.[1]
    expect(insertCall).toBeTruthy()
    expect(insertCall?.params[2]).toBe('unused:pr-mock')
    expect(insertCall?.params[3]).toMatch(/^[a-f0-9]{64}$/)
    expect(insertCall?.params[2]).not.toBe(emailedToken)
    expect(insertCall?.params[3]).not.toBe(emailedToken)
  })

  it('verifies and resets tokens while invalidating sessions', async () => {
    const resetRow = {
      id: 'pr_1',
      user_id: 'user_1',
      expires_at: '2099-01-01T00:00:00.000Z',
      used: 0,
    }

    const db = createMockDb({
      'SELECT id, user_id, expires_at, used FROM password_resets\n     WHERE used = 0\n       AND (token_hash = ? OR (token_hash IS NULL AND token = ?))\n     ORDER BY created_at DESC\n     LIMIT 1': {
        first: resetRow,
      },
      'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?': {
        run: { success: true },
      },
      'UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0': {
        run: { success: true },
      },
      'DELETE FROM sessions WHERE user_id = ?': {
        run: { success: true },
      },
    })

    const app = buildApp()
    const verifyResponse = await app.request('/password-reset/verify/some-token', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    }, {
      DB: db,
      JWT_SECRET: 'secret',
      RESEND_API_KEY: 'resend-key',
      FRONTEND_URL: 'https://example.com',
    } as any)

    expect(verifyResponse.status).toBe(200)
    expect(verifyResponse.headers.get('cache-control')).toContain('private')
    expect(verifyResponse.headers.get('cache-control')).toContain('no-store')

    const resetResponse = await app.request('/password-reset/reset', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ token: 'some-token', password: 'NewPassword123!' }),
    }, {
      DB: db,
      JWT_SECRET: 'secret',
      RESEND_API_KEY: 'resend-key',
      FRONTEND_URL: 'https://example.com',
    } as any)

    expect(resetResponse.status).toBe(200)
    expect(resetResponse.headers.get('cache-control')).toContain('private')
    expect(resetResponse.headers.get('cache-control')).toContain('no-store')
    expect(db.calls.some((call) => call.sql.includes('UPDATE users SET password_hash'))).toBe(true)
    expect(db.calls.some((call) => call.sql.includes('DELETE FROM sessions'))).toBe(true)
  })
})
