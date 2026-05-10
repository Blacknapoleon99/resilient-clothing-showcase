import { describe, expect, it } from 'vitest'
import { buildOrderReceiptEmail, normalizeReceiptRecipients } from '../orderEmails'

describe('order receipt emails', () => {
  it('builds branded HTML and plain text receipt content', () => {
    const email = buildOrderReceiptEmail({
      id: 'order_123',
      order_number: 'RSLNT-TEST',
      customer_name: 'Kevin Test',
      total_amount: 5000,
      items: JSON.stringify([{ name: 'Vintage Tee', price: 50, quantity: 1, color: 'Black', size: 'XL' }]),
      shipping_address: JSON.stringify({
        name: 'Kevin Test',
        address: {
          line1: '123 Test St',
          city: 'Diamond Bar',
          state: 'CA',
          postal_code: '91765',
          country: 'US',
        },
      }),
    }, {
      metadata: { frontendUrl: 'https://example.com' },
    })

    expect(email.subject).toBe('Order Confirmed - RSLNT-TEST')
    expect(email.html).toContain('Order Confirmed')
    expect(email.html).toContain('RSLNT-TEST')
    expect(email.text).toContain('Order Number: RSLNT-TEST')
    expect(email.text).toContain('Track Order: https://example.com/track/RSLNT-TEST')
  })

  it('deduplicates and validates receipt recipients', () => {
    const result = normalizeReceiptRecipients([
      'admin@example.com',
      'admin@example.com',
      'bad-email',
    ])

    expect(result.recipients).toEqual(['admin@example.com'])
    expect(result.invalidRecipients).toEqual(['bad-email'])
  })
})
