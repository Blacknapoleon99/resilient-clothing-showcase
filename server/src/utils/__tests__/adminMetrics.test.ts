import { describe, expect, it } from 'vitest'
import {
  createDataFingerprint,
  getNetRevenueCents,
  isRevenueEligibleOrder,
} from '../adminMetrics'

describe('adminMetrics revenue eligibility', () => {
  it('counts paid orders as revenue eligible', () => {
    expect(isRevenueEligibleOrder({ status: 'processing', paymentStatus: 'paid' })).toBe(true)
    expect(getNetRevenueCents({ totalAmountCents: 50, refundedAmountCents: 0 })).toBe(50)
  })

  it('counts partially refunded orders as net revenue', () => {
    expect(isRevenueEligibleOrder({ status: 'delivered', paymentStatus: 'partially_refunded' })).toBe(true)
    expect(getNetRevenueCents({ totalAmountCents: 500, refundedAmountCents: 200 })).toBe(300)
  })

  it('does not count refunded, cancelled, or failed orders as revenue', () => {
    expect(isRevenueEligibleOrder({ status: 'delivered', paymentStatus: 'refunded' })).toBe(false)
    expect(isRevenueEligibleOrder({ status: 'cancelled', paymentStatus: 'paid' })).toBe(false)
    expect(isRevenueEligibleOrder({ status: 'failed', paymentStatus: 'paid' })).toBe(false)
  })

  it('counts legacy paid status rows when payment status is missing', () => {
    expect(isRevenueEligibleOrder({ status: 'paid', paymentStatus: null })).toBe(true)
    expect(isRevenueEligibleOrder({ status: 'shipped', payment_status: '' })).toBe(true)
    expect(isRevenueEligibleOrder({ status: 'delivered' })).toBe(true)
  })

  it('clamps net revenue at zero', () => {
    expect(getNetRevenueCents({ total_amount: 100, refunded_amount_cents: 250 })).toBe(0)
  })

  it('creates stable fingerprints and changes when source totals change', () => {
    const source = {
      totalOrders: 1,
      revenueEligibleOrders: 1,
      netRevenueCents: 50,
      latestOrder: { id: 'order_1', createdAt: '2026-04-29T00:00:00Z' },
    }

    expect(createDataFingerprint(source)).toBe(createDataFingerprint(source))
    expect(createDataFingerprint(source)).not.toBe(createDataFingerprint({ ...source, netRevenueCents: 0 }))
  })
})
