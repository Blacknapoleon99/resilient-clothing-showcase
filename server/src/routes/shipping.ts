import { Hono } from 'hono'
import { authenticate, requireManager } from '../middleware/auth'
import type { AppEnv } from '../types/app'
import { getRequestMeta, logAudit } from '../utils/audit'
import { isValidCountryCodes, normalizeCountryCode, parseCountryCodes, shippingRateMatchesCountry } from '../utils/shipping'

type ShippingRatePayload = {
  regionName?: string
  displayName?: string
  priceCents?: number
  minDays?: number | null
  maxDays?: number | null
  countryCodes?: string
  active?: boolean
  sortOrder?: number
}

export const shippingRoutes = new Hono<AppEnv>()

function mapShippingRate(rate: any) {
  return {
    id: rate.id,
    regionName: rate.region_name,
    displayName: rate.display_name,
    priceCents: Number(rate.price_cents || 0),
    minDays: rate.min_days,
    maxDays: rate.max_days,
    countryCodes: rate.country_codes,
    active: rate.active === 1,
    sortOrder: Number(rate.sort_order || 0),
    createdAt: rate.created_at,
  }
}

function validateShippingPayload(payload: ShippingRatePayload, partial = false) {
  if (!partial && (!payload.regionName || !payload.displayName || payload.priceCents === undefined || !payload.countryCodes)) {
    return 'Missing required fields'
  }
  if (payload.priceCents !== undefined && (!Number.isInteger(payload.priceCents) || payload.priceCents < 0)) {
    return 'Price must be a non-negative integer in cents'
  }
  if (payload.sortOrder !== undefined && (!Number.isInteger(payload.sortOrder) || payload.sortOrder < 0)) {
    return 'Sort order must be a non-negative integer'
  }
  if (payload.countryCodes !== undefined && !isValidCountryCodes(payload.countryCodes)) {
    return 'Country codes must be * or a comma-separated list of ISO-2 country codes'
  }
  if (payload.minDays !== undefined && payload.maxDays !== undefined && payload.minDays !== null && payload.maxDays !== null && payload.minDays > payload.maxDays) {
    return 'Minimum delivery days cannot exceed maximum delivery days'
  }
  return null
}

// POST /shipping/quote - Quote shipping rates for a country
shippingRoutes.post('/quote', async (c) => {
  try {
    const { countryCode } = await c.req.json() as { countryCode?: string; cartSubtotalCents?: number }
    if (!countryCode) {
      return c.json({ success: false, error: 'countryCode is required' }, 400)
    }

    const normalizedCountry = normalizeCountryCode(countryCode)
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM shipping_rates WHERE active = 1 ORDER BY sort_order ASC'
    ).all()

    const rates = (results || [])
      .filter((rate: any) => shippingRateMatchesCountry(rate.country_codes, normalizedCountry))
      .map(mapShippingRate)

    return c.json({ success: true, data: { rates } })
  } catch (error) {
    console.error('Quote shipping rates error:', error)
    return c.json({ success: false, error: 'Failed to quote shipping rates' }, 500)
  }
})

// GET /shipping/rates - Get all active shipping rates (public)
shippingRoutes.get('/rates', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM shipping_rates WHERE active = 1 ORDER BY sort_order ASC'
    ).all()

    return c.json({
      success: true,
      data: (results || []).map(mapShippingRate),
    })
  } catch (error) {
    console.error('Get shipping rates error:', error)
    return c.json({ success: false, error: 'Failed to fetch shipping rates' }, 500)
  }
})

// GET /shipping/rates/admin - Get all shipping rates including inactive (admin)
shippingRoutes.get('/rates/admin', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const { results } = await c.env.DB.prepare(
      'SELECT * FROM shipping_rates ORDER BY sort_order ASC'
    ).all()

    return c.json({ success: true, data: (results || []).map(mapShippingRate) })
  } catch (error) {
    console.error('Get admin shipping rates error:', error)
    return c.json({ success: false, error: 'Failed to fetch shipping rates' }, 500)
  }
})

// POST /shipping/rates - Create new shipping rate (admin)
shippingRoutes.post('/rates', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const payload = await c.req.json() as ShippingRatePayload
    const validationError = validateShippingPayload(payload)
    if (validationError) {
      return c.json({ success: false, error: validationError }, 400)
    }

    const id = `ship_${Date.now()}`
    await c.env.DB.prepare(`
      INSERT INTO shipping_rates (id, region_name, display_name, price_cents, min_days, max_days, country_codes, active, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, datetime('now'))
    `).bind(
      id,
      payload.regionName,
      payload.displayName,
      payload.priceCents,
      payload.minDays ?? null,
      payload.maxDays ?? null,
      parseCountryCodes(payload.countryCodes!).join(','),
      payload.sortOrder || 0,
    ).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'shipping.create',
      targetType: 'shipping_rate',
      targetId: id,
      details: payload,
      ...getRequestMeta(c),
    })

    return c.json({ success: true, data: { id }, message: 'Shipping rate created' })
  } catch (error) {
    console.error('Create shipping rate error:', error)
    return c.json({ success: false, error: 'Failed to create shipping rate' }, 500)
  }
})

// PUT /shipping/rates/:id - Update shipping rate (admin)
shippingRoutes.put('/rates/:id', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const id = c.req.param('id')
    const payload = await c.req.json() as ShippingRatePayload
    const validationError = validateShippingPayload(payload, true)
    if (validationError) {
      return c.json({ success: false, error: validationError }, 400)
    }

    const updates: string[] = []
    const params: any[] = []

    if (payload.regionName !== undefined) { updates.push('region_name = ?'); params.push(payload.regionName) }
    if (payload.displayName !== undefined) { updates.push('display_name = ?'); params.push(payload.displayName) }
    if (payload.priceCents !== undefined) { updates.push('price_cents = ?'); params.push(payload.priceCents) }
    if (payload.minDays !== undefined) { updates.push('min_days = ?'); params.push(payload.minDays) }
    if (payload.maxDays !== undefined) { updates.push('max_days = ?'); params.push(payload.maxDays) }
    if (payload.countryCodes !== undefined) { updates.push('country_codes = ?'); params.push(parseCountryCodes(payload.countryCodes).join(',')) }
    if (payload.active !== undefined) { updates.push('active = ?'); params.push(payload.active ? 1 : 0) }
    if (payload.sortOrder !== undefined) { updates.push('sort_order = ?'); params.push(payload.sortOrder) }

    if (updates.length === 0) {
      return c.json({ success: false, error: 'No fields to update' }, 400)
    }

    updates.push("updated_at = datetime('now')")
    params.push(id)

    await c.env.DB.prepare(`UPDATE shipping_rates SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'shipping.update',
      targetType: 'shipping_rate',
      targetId: id,
      details: payload,
      ...getRequestMeta(c),
    })

    return c.json({ success: true, message: 'Shipping rate updated' })
  } catch (error) {
    console.error('Update shipping rate error:', error)
    return c.json({ success: false, error: 'Failed to update shipping rate' }, 500)
  }
})

// DELETE /shipping/rates/:id - Delete shipping rate (admin)
shippingRoutes.delete('/rates/:id', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const id = c.req.param('id')
    await c.env.DB.prepare('DELETE FROM shipping_rates WHERE id = ?').bind(id).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'shipping.delete',
      targetType: 'shipping_rate',
      targetId: id,
      ...getRequestMeta(c),
    })

    return c.json({ success: true, message: 'Shipping rate deleted' })
  } catch (error) {
    console.error('Delete shipping rate error:', error)
    return c.json({ success: false, error: 'Failed to delete shipping rate' }, 500)
  }
})

export default shippingRoutes
