import { describe, expect, it } from 'vitest'
import {
  buildPromoBannerDiscountLine,
  buildPublicPromoBannerPayload,
  isPromoBannerDiscountCurrentlyValid,
  normalizePromoBannerSettings,
} from '../promoBanner'

const now = new Date('2026-05-09T12:00:00.000Z')

describe('promo banner utils', () => {
  it('defaults to disabled settings when no banner is stored', () => {
    expect(normalizePromoBannerSettings(null)).toMatchObject({
      enabled: false,
      headline: "TODAY'S LIMITED TIME OFFER",
      selectedDiscountIds: [],
      backgroundColor: '#b80000',
      textColor: '#ffffff',
      accentColor: '#ffffff',
    })
  })

  it('sanitizes plain-text settings and color fields', () => {
    expect(normalizePromoBannerSettings({
      enabled: true,
      headline: '  Big\nSale  ',
      footerText: 'Use codes at checkout\t',
      selectedDiscountIds: ['disc_1', 'disc_1', 'disc_2'],
      backgroundColor: '#111111',
      textColor: 'red',
      accentColor: '#AbC123',
    })).toMatchObject({
      enabled: true,
      headline: 'Big Sale',
      footerText: 'Use codes at checkout',
      selectedDiscountIds: ['disc_1', 'disc_2'],
      backgroundColor: '#111111',
      textColor: '#ffffff',
      accentColor: '#AbC123',
    })
  })

  it('builds labels for all supported discount code types', () => {
    expect(buildPromoBannerDiscountLine({
      id: 'disc_pct',
      code: 'SAVE20',
      type: 'percentage',
      amount: 20,
    })?.label).toBe('20% off - Use Code: SAVE20')

    expect(buildPromoBannerDiscountLine({
      id: 'disc_fixed',
      code: 'TAKE10',
      type: 'fixed',
      amount: 1000,
    })?.label).toBe('$10.00 off - Use Code: TAKE10')

    expect(buildPromoBannerDiscountLine({
      id: 'disc_ship',
      code: 'SHIPFREE',
      type: 'free_shipping',
      amount: 0,
    })?.label).toBe('Free shipping - Use Code: SHIPFREE')

    expect(buildPromoBannerDiscountLine({
      id: 'disc_bg30',
      code: 'BG30',
      type: 'buy_x_get_y',
      amount: 30,
      rule_config: JSON.stringify({
        buyQuantity: 1,
        getQuantity: 1,
        getPercentOff: 30,
        minEligibleQuantity: 2,
        scope: { type: 'all', categories: [], productIds: [] },
      }),
    })?.label).toBe('Buy 1, get 1 30% off - Use Code: BG30')
  })

  it('filters inactive, expired, and maxed-out selected codes from the public payload', () => {
    const payload = buildPublicPromoBannerPayload({
      enabled: true,
      headline: 'Sale',
      footerText: 'Limited time',
      selectedDiscountIds: ['active', 'inactive', 'expired', 'maxed'],
      backgroundColor: '#b80000',
      textColor: '#ffffff',
      accentColor: '#ffffff',
    }, [
      {
        id: 'active',
        code: 'SAVE20',
        type: 'percentage',
        amount: 20,
        active: 1,
        used_count: 1,
        max_uses: 5,
        expires_at: '2026-05-10T12:00:00.000Z',
      },
      {
        id: 'inactive',
        code: 'OFF',
        type: 'percentage',
        amount: 10,
        active: 0,
      },
      {
        id: 'expired',
        code: 'OLD',
        type: 'percentage',
        amount: 10,
        active: 1,
        expires_at: '2026-05-08T12:00:00.000Z',
      },
      {
        id: 'maxed',
        code: 'USED',
        type: 'percentage',
        amount: 10,
        active: 1,
        used_count: 10,
        max_uses: 10,
      },
    ], now)

    expect(payload?.discounts).toHaveLength(1)
    expect(payload?.discounts[0].code).toBe('SAVE20')
  })

  it('returns no public payload when disabled or when selected codes are not valid', () => {
    const discount = {
      id: 'disc_1',
      code: 'SAVE20',
      type: 'percentage',
      amount: 20,
      active: 1,
    }

    expect(buildPublicPromoBannerPayload({
      enabled: false,
      selectedDiscountIds: ['disc_1'],
    }, [discount], now)).toBeNull()

    expect(buildPublicPromoBannerPayload({
      enabled: true,
      selectedDiscountIds: ['disc_1'],
    }, [{ ...discount, active: 0 }], now)).toBeNull()
  })

  it('recognizes currently valid codes for admin option state', () => {
    expect(isPromoBannerDiscountCurrentlyValid({
      id: 'disc_1',
      code: 'SAVE20',
      type: 'percentage',
      amount: 20,
      active: 1,
      expires_at: '2026-05-10T12:00:00.000Z',
    }, now)).toBe(true)

    expect(isPromoBannerDiscountCurrentlyValid({
      id: 'disc_2',
      code: 'OLD',
      type: 'percentage',
      amount: 20,
      active: 1,
      expires_at: '2026-05-08T12:00:00.000Z',
    }, now)).toBe(false)
  })
})
