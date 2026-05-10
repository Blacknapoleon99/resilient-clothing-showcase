import { Hono } from 'hono'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const managerMiddleware = vi.hoisted(() => async (c: any, next: () => Promise<void>) => {
  c.set('user', {
    userId: 'admin_1',
    email: 'admin@example.com',
    role: 'manager',
  })
  await next()
})

vi.mock('../../middleware/auth', () => ({
  requireManager: [managerMiddleware],
}))

import { discountRoutes } from '../../routes/discounts'

type MockDbOptions = {
  contentValue?: string | null
  discounts?: any[]
  existingContent?: boolean
}

function createMockDb(options: MockDbOptions = {}) {
  const calls: Array<{ sql: string; params: unknown[]; kind: string }> = []

  function resultFor(sql: string, params: unknown[]) {
    return {
      async first() {
        calls.push({ sql, params, kind: 'first' })
        if (sql.includes('SELECT value FROM site_content')) {
          return options.contentValue ? { value: options.contentValue } : null
        }
        if (sql.includes('SELECT id FROM site_content')) {
          return options.existingContent ? { id: 'content_1' } : null
        }
        return null
      },
      async all() {
        calls.push({ sql, params, kind: 'all' })
        if (sql.includes('FROM discount_codes')) {
          return { results: options.discounts || [] }
        }
        return { results: [] }
      },
      async run() {
        calls.push({ sql, params, kind: 'run' })
        return { success: true }
      },
    }
  }

  return {
    calls,
    prepare(sql: string) {
      const unbound = resultFor(sql, [])
      return {
        all: unbound.all,
        first: unbound.first,
        run: unbound.run,
        bind(...params: unknown[]) {
          return resultFor(sql, params)
        },
      }
    },
  } as unknown as D1Database & { calls: Array<{ sql: string; params: unknown[]; kind: string }> }
}

function buildApp() {
  const app = new Hono<{
    Bindings: { DB: D1Database; JWT_SECRET: string }
  }>()

  app.route('/discounts', discountRoutes)
  return app
}

describe('promo banner routes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns no public banner when settings are missing or disabled', async () => {
    const app = buildApp()
    const response = await app.request('/discounts/banner', {
      method: 'GET',
    }, {
      DB: createMockDb(),
      JWT_SECRET: 'test',
    } as any)

    expect(response.status).toBe(200)
    const body = (await response.json()) as any
    expect(body.success).toBe(true)
    expect(body.data).toBeNull()
  })

  it('returns selected active discount lines publicly', async () => {
    const db = createMockDb({
      contentValue: JSON.stringify({
        enabled: true,
        headline: 'Sale',
        selectedDiscountIds: ['disc_1', 'disc_2'],
        backgroundColor: '#b80000',
        textColor: '#ffffff',
        accentColor: '#ffffff',
      }),
      discounts: [
        {
          id: 'disc_1',
          code: 'SAVE20',
          type: 'percentage',
          amount: 20,
          active: 1,
        },
        {
          id: 'disc_2',
          code: 'OLD',
          type: 'percentage',
          amount: 10,
          active: 0,
        },
      ],
    })
    const app = buildApp()
    const response = await app.request('/discounts/banner', {
      method: 'GET',
    }, {
      DB: db,
      JWT_SECRET: 'test',
    } as any)

    expect(response.status).toBe(200)
    const body = (await response.json()) as any
    expect(body.success).toBe(true)
    expect(body.data.headline).toBe('Sale')
    expect(body.data.discounts).toHaveLength(1)
    expect(body.data.discounts[0].label).toBe('20% off - Use Code: SAVE20')
  })

  it('persists admin banner settings in site content', async () => {
    const db = createMockDb({
      discounts: [
        {
          id: 'disc_1',
          code: 'SAVE20',
          type: 'percentage',
          amount: 20,
          active: 1,
        },
      ],
    })
    const app = buildApp()
    const response = await app.request('/discounts/admin/banner', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enabled: true,
        headline: 'Sale',
        selectedDiscountIds: ['disc_1'],
        backgroundColor: '#111111',
        textColor: '#ffffff',
        accentColor: '#ffffff',
      }),
    }, {
      DB: db,
      JWT_SECRET: 'test',
    } as any)

    expect(response.status).toBe(200)
    const body = (await response.json()) as any
    expect(body.success).toBe(true)
    expect(db.calls.some((call) => call.sql.includes('INSERT INTO site_content'))).toBe(true)
  })
})
