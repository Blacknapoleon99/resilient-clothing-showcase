import { describe, expect, it } from 'vitest'
import {
  buildTrackingUrl,
  getCustomTrackingUrl,
  getCustomerOrderNote,
  isValidOrderStatus,
  normalizeTrackingLookup,
  normalizeTrackingUrl,
  orderContainsProduct,
  parseOrderItems,
  parseStoredShippingAddress,
  sanitizeCustomerName,
  sanitizePublicShippingAddress,
  resolveTrackingUrl,
} from '../orders'

describe('orders utils', () => {
  it('normalizes tracking lookups to uppercase trimmed values', () => {
    expect(normalizeTrackingLookup(' ord-123  ')).toBe('ORD-123')
  })

  it('validates standardized order statuses', () => {
    expect(isValidOrderStatus('processing')).toBe(true)
    expect(isValidOrderStatus('refunded')).toBe(true)
    expect(isValidOrderStatus('disputed')).toBe(true)
  })

  it('parses order items and detects product membership', () => {
    const raw = JSON.stringify([
      { id: 'prod_1', name: 'Tee', quantity: 1 },
      { productId: 'prod_2', name: 'Hoodie', quantity: 2 },
    ])

    expect(parseOrderItems(raw)).toHaveLength(2)
    expect(orderContainsProduct(raw, 'prod_1')).toBe(true)
    expect(orderContainsProduct(raw, 'prod_2')).toBe(true)
    expect(orderContainsProduct(raw, 'prod_3')).toBe(false)
  })

  it('sanitizes customer names and public shipping payloads', () => {
    expect(sanitizeCustomerName('Jane Doe')).toBe('Jane')
    expect(sanitizeCustomerName(null)).toBeNull()

    expect(sanitizePublicShippingAddress(JSON.stringify({
      address: {
        line1: '123 Main St',
        city: 'Austin',
        state: 'TX',
        postal_code: '78701',
        country: 'US',
      },
    }))).toEqual({
      city: 'Austin',
      state: 'TX',
      country: 'US',
    })
  })

  it('extracts customer notes and normalized stored shipping addresses', () => {
    expect(getCustomerOrderNote(JSON.stringify({ note: 'Leave at front desk' }))).toBe('Leave at front desk')
    expect(getCustomerOrderNote(JSON.stringify({ customerNote: 'Ring the bell' }))).toBe('Ring the bell')
    expect(getCustomerOrderNote(null)).toBeNull()

    expect(parseStoredShippingAddress(JSON.stringify({
      name: 'Jane Doe',
      phone: '+1 555 123 4567',
      address: {
        line1: '123 Main St',
        line2: 'Suite 4',
        city: 'Austin',
        state: 'TX',
        postal_code: '78701',
        country: 'US',
      },
    }))).toEqual({
      name: 'Jane Doe',
      phone: '+1 555 123 4567',
      line1: '123 Main St',
      line2: 'Suite 4',
      city: 'Austin',
      state: 'TX',
      postal_code: '78701',
      country: 'US',
    })
  })

  it('builds carrier-specific tracking URLs', () => {
    expect(buildTrackingUrl('9400', 'USPS')).toContain('usps.com')
    expect(buildTrackingUrl('1Z999', 'UPS')).toContain('ups.com')
    expect(buildTrackingUrl('9400 1234', 'USPS')).toContain('9400%201234')
    expect(buildTrackingUrl('123', 'Unknown')).toBeNull()
  })

  it('normalizes custom tracking URLs and prefers them over carrier defaults', () => {
    const metadata = JSON.stringify({ trackingUrl: 'https://carrier.example/track/abc' })

    expect(normalizeTrackingUrl('http://carrier.example/track/abc')).toBeNull()
    expect(getCustomTrackingUrl(metadata)).toBe('https://carrier.example/track/abc')
    expect(resolveTrackingUrl('9400', 'USPS', metadata)).toBe('https://carrier.example/track/abc')
  })
})
