import { Hono } from 'hono'
import type { AppEnv } from '../types/app'
import { requireManager } from '../middleware/auth'

export const stripeRoutes = new Hono<AppEnv>()

function formEncode(params: Record<string, string>) {
  return Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')
}

function safeOrigin(value: string) {
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

function isProductionFrontend(frontendUrl: string) {
  const frontendOrigin = safeOrigin(frontendUrl)
  if (!frontendOrigin) return true
  return !frontendOrigin.includes('localhost') && !frontendOrigin.includes('127.0.0.1')
}

function isAllowedCheckoutRedirect(url: string, frontendUrl: string) {
  const targetOrigin = safeOrigin(url)
  if (!targetOrigin) return false

  const frontendOrigin = safeOrigin(frontendUrl)
  const productionOrigins = new Set<string>([
    'https://example.com',
    'https://www.example.com',
    'https://resilient-client.pages.dev',
  ])

  if (frontendOrigin) productionOrigins.add(frontendOrigin)

  if (isProductionFrontend(frontendUrl)) {
    return productionOrigins.has(targetOrigin)
  }

  const developmentOrigins = new Set<string>([
    ...productionOrigins,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ])

  return developmentOrigins.has(targetOrigin)
}

stripeRoutes.post('/checkout', ...requireManager, async (c) => {
  try {
    const body = await c.req.json()
    const items = Array.isArray(body.items) ? body.items : []
    const currency = (body.currency || 'usd').toLowerCase()
    const successUrl = body.successUrl || `${c.env.FRONTEND_URL}/`
    const cancelUrl = body.cancelUrl || `${c.env.FRONTEND_URL}/`

    if (!isAllowedCheckoutRedirect(successUrl, c.env.FRONTEND_URL) || !isAllowedCheckoutRedirect(cancelUrl, c.env.FRONTEND_URL)) {
      return c.json({ success: false, error: 'Invalid redirect URL' }, 400)
    }

    if (!c.env.STRIPE_SECRET_KEY) {
      return c.json({ success: false, error: 'Stripe is not configured' }, 500)
    }

    // Build form body with nested line_items
    const base: Record<string, string> = {
      mode: 'payment',
      'success_url': successUrl,
      'cancel_url': cancelUrl,
    }

    items.forEach((it: any, idx: number) => {
      const amountCents = Math.max(0, Math.round(Number(it.amount) || 0))
      const quantity = Math.max(1, Number(it.quantity) || 1)
      base[`line_items[${idx}][price_data][currency]`] = currency
      base[`line_items[${idx}][price_data][unit_amount]`] = String(amountCents)
      base[`line_items[${idx}][price_data][product_data][name]`] = String(it.name || 'Item')
      if (it.image) {
        base[`line_items[${idx}][price_data][product_data][images][0]`] = String(it.image)
      }
      base[`line_items[${idx}][quantity]`] = String(quantity)
    })

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${c.env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formEncode(base)
    })

    if (!res.ok) {
      const text = await res.text()
      console.error('Stripe error:', text)
      return c.json({ success: false, error: 'Failed to create checkout session' }, 500)
    }

    const session = await res.json() as { url?: string }
    return c.json({ success: true, data: { url: session.url } })
  } catch (err: any) {
    console.error('Checkout error:', err)
    return c.json({ success: false, error: 'Server error' }, 500)
  }
})

export default stripeRoutes

