import { Hono } from 'hono'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const managerMiddleware = vi.hoisted(() => async (c: any, next: () => Promise<void>) => {
  c.set('user', {
    userId: 'admin_1',
    email: 'admin@example.com',
    role: 'manager',
    totpEnabled: true,
  })
  await next()
})

vi.mock('../../middleware/auth', () => ({
  requireManager: [managerMiddleware],
}))

import { siteSettingsRoutes } from '../../routes/siteSettings'

function createMockDb(queryMap: Record<string, { first?: any; run?: any }>) {
  const calls: Array<{ sql: string; params: unknown[]; kind: string }> = []

  return {
    calls,
    prepare(sql: string) {
      return {
        bind(...params: unknown[]) {
          return {
            async first() {
              calls.push({ sql, params, kind: 'first' })
              return queryMap[sql]?.first ?? null
            },
            async run() {
              calls.push({ sql, params, kind: 'run' })
              return queryMap[sql]?.run ?? { success: true }
            },
          }
        },
      }
    },
  } as unknown as D1Database & { calls: Array<{ sql: string; params: unknown[]; kind: string }> }
}

function buildApp() {
  const app = new Hono<{
    Bindings: { DB: D1Database }
  }>()

  app.route('/site-settings', siteSettingsRoutes)
  return app
}

describe('site settings route', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns the default password gate when no stored setting exists', async () => {
    const db = createMockDb({
      'SELECT value, updated_at, updated_by FROM site_content WHERE key = ?': {
        first: null,
      },
    })

    const app = buildApp()
    const response = await app.request('/site-settings/password-gate', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    }, {
      DB: db,
    } as any)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('no-store')

    const body = (await response.json()) as any
    expect(body.success).toBe(true)
    expect(body.data.enabled).toBe(true)
    expect(body.data.source).toBe('default')
  })

  it('persists a toggled password gate setting for admins', async () => {
    const db = createMockDb({
      'SELECT value, updated_at, updated_by FROM site_content WHERE key = ?': {
        first: null,
      },
      'SELECT id FROM site_content WHERE key = ?': {
        first: null,
      },
      'INSERT INTO site_content (id, key, value, type, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)': {
        run: { success: true },
      },
    })

    const app = buildApp()
    const response = await app.request('/site-settings/password-gate', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ enabled: false }),
    }, {
      DB: db,
    } as any)

    expect(response.status).toBe(200)
    const body = (await response.json()) as any
    expect(body.success).toBe(true)
    expect(body.data.enabled).toBe(false)
    expect(body.data.source).toBe('database')
    expect(db.calls.some((call) => call.sql.includes('INSERT INTO site_content'))).toBe(true)
  })
})
