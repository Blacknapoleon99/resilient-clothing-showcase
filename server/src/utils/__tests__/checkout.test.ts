import { describe, expect, it } from 'vitest'
import {
  calculateRefundedStatus,
  isStripeTaxEnabled,
  parseAllowedCheckoutCountries,
} from '../checkout'

describe('checkout utils', () => {
  it('defaults checkout destinations to a conservative US-only list', () => {
    expect(parseAllowedCheckoutCountries(undefined)).toEqual(['US'])
    expect(parseAllowedCheckoutCountries('')).toEqual(['US'])
  })

  it('normalizes and deduplicates configured checkout countries', () => {
    expect(parseAllowedCheckoutCountries('us, ca, us, gb')).toEqual(['US', 'CA', 'GB'])
  })

  it('detects Stripe Tax feature flags from env-style values', () => {
    expect(isStripeTaxEnabled('true')).toBe(true)
    expect(isStripeTaxEnabled('enabled')).toBe(true)
    expect(isStripeTaxEnabled('0')).toBe(false)
    expect(isStripeTaxEnabled(undefined)).toBe(false)
  })

  it('maps refunded totals to partial and full refund states', () => {
    expect(calculateRefundedStatus(10000, 0)).toEqual({
      orderStatus: 'paid',
      paymentStatus: 'paid',
    })

    expect(calculateRefundedStatus(10000, 2500)).toEqual({
      orderStatus: 'partially_refunded',
      paymentStatus: 'partially_refunded',
    })

    expect(calculateRefundedStatus(10000, 10000)).toEqual({
      orderStatus: 'refunded',
      paymentStatus: 'refunded',
    })
  })
})
