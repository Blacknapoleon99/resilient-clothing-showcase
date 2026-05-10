import { describe, expect, it } from 'vitest'
import {
  buildDiscountApplication,
  isSupportedDiscountType,
  validateDiscountConfig,
} from '../discounts'

describe('discount utils', () => {
  it('validates supported discount types', () => {
    expect(isSupportedDiscountType('percentage')).toBe(true)
    expect(isSupportedDiscountType('fixed')).toBe(true)
    expect(isSupportedDiscountType('free_shipping')).toBe(true)
    expect(isSupportedDiscountType('buy_x_get_y')).toBe(true)
    expect(isSupportedDiscountType('bogus')).toBe(false)
  })

  it('calculates percentage and fixed order discounts', () => {
    expect(buildDiscountApplication({
      id: 'disc_pct',
      code: 'SAVE20',
      type: 'percentage',
      amount: 20,
    }, 5000)).toMatchObject({
      appliesTo: 'order',
      discountAmount: 1000,
      shippingDiscountAmount: 0,
      description: '20% off',
    })

    expect(buildDiscountApplication({
      id: 'disc_fixed',
      code: 'TAKE10',
      type: 'fixed',
      amount: 1000,
    }, 500)).toMatchObject({
      appliesTo: 'order',
      discountAmount: 500,
      shippingDiscountAmount: 0,
      description: '$10.00 off',
    })
  })

  it('calculates free shipping discounts against the selected rate', () => {
    expect(buildDiscountApplication({
      id: 'disc_ship',
      code: 'SHIPFREE',
      type: 'free_shipping',
      amount: 0,
    }, 5000, 1295)).toMatchObject({
      appliesTo: 'shipping',
      discountAmount: 0,
      shippingDiscountAmount: 1295,
      description: 'Free shipping',
    })
  })

  it('validates creation payloads by discount type', () => {
    expect(validateDiscountConfig('percentage', 20)).toBeNull()
    expect(validateDiscountConfig('fixed', 500)).toBeNull()
    expect(validateDiscountConfig('free_shipping', 0)).toBeNull()
    expect(validateDiscountConfig('buy_x_get_y', 30, {
      buyQuantity: 1,
      getQuantity: 1,
      getPercentOff: 30,
      minEligibleQuantity: 2,
      scope: { type: 'all', categories: [], productIds: [] },
    })).toBeNull()
    expect(validateDiscountConfig('percentage', 0)).not.toBeNull()
    expect(validateDiscountConfig('fixed', 0)).not.toBeNull()
    expect(validateDiscountConfig('buy_x_get_y', 30, {
      buyQuantity: 1,
      getQuantity: 1,
      getPercentOff: 30,
      minEligibleQuantity: 1,
      scope: { type: 'all', categories: [], productIds: [] },
    })).not.toBeNull()
  })

  it('calculates BG30 as buy 1 get 1 at 30% off the cheapest qualifying unit', () => {
    expect(buildDiscountApplication({
      id: 'disc_bg30',
      code: 'BG30',
      type: 'buy_x_get_y',
      amount: 30,
      ruleConfig: {
        buyQuantity: 1,
        getQuantity: 1,
        getPercentOff: 30,
        minEligibleQuantity: 2,
        scope: { type: 'all', categories: [], productIds: [] },
      },
    }, 9000, 0, [
      { id: 'expensive', priceCents: 5000, quantity: 1, category: 'TOPS' },
      { id: 'cheap', priceCents: 4000, quantity: 1, category: 'TOPS' },
    ])).toMatchObject({
      appliesTo: 'order',
      discountAmount: 1200,
      discountedQuantity: 1,
      eligibleQuantity: 2,
      requiredQuantity: 2,
      description: 'Buy 1, get 1 30% off',
    })
  })

  it('calculates BG50 and 1FREE with per-code minimum quantities', () => {
    expect(buildDiscountApplication({
      id: 'disc_bg50',
      code: 'BG50',
      type: 'buy_x_get_y',
      amount: 50,
      ruleConfig: {
        buyQuantity: 2,
        getQuantity: 1,
        getPercentOff: 50,
        minEligibleQuantity: 3,
        scope: { type: 'all', categories: [], productIds: [] },
      },
    }, 12000, 0, [
      { id: 'tee', priceCents: 4000, quantity: 3, category: 'TOPS' },
    ])).toMatchObject({
      discountAmount: 2000,
      discountedQuantity: 1,
      requiredQuantity: 3,
      description: 'Buy 2, get 1 50% off',
    })

    expect(buildDiscountApplication({
      id: 'disc_free',
      code: '1FREE',
      type: 'buy_x_get_y',
      amount: 100,
      ruleConfig: {
        buyQuantity: 3,
        getQuantity: 1,
        getPercentOff: 100,
        minEligibleQuantity: 4,
        scope: { type: 'all', categories: [], productIds: [] },
      },
    }, 16000, 0, [
      { id: 'tee', priceCents: 4000, quantity: 4, category: 'TOPS' },
    ])).toMatchObject({
      discountAmount: 4000,
      discountedQuantity: 1,
      requiredQuantity: 4,
      description: 'Buy 3, get 1 free',
    })
  })

  it('does not apply buy/get promos when the cart does not qualify', () => {
    expect(buildDiscountApplication({
      id: 'disc_free',
      code: '1FREE',
      type: 'buy_x_get_y',
      amount: 100,
      ruleConfig: {
        buyQuantity: 3,
        getQuantity: 1,
        getPercentOff: 100,
        minEligibleQuantity: 4,
        scope: { type: 'all', categories: [], productIds: [] },
      },
    }, 12000, 0, [
      { id: 'tee', priceCents: 4000, quantity: 3, category: 'TOPS' },
    ])).toMatchObject({
      discountAmount: 0,
      discountedQuantity: 0,
      eligibleQuantity: 3,
      requiredQuantity: 4,
    })
  })

  it('applies buy/get promos only to scoped products or categories', () => {
    expect(buildDiscountApplication({
      id: 'disc_cat',
      code: 'TOPS30',
      type: 'buy_x_get_y',
      amount: 30,
      ruleConfig: {
        buyQuantity: 1,
        getQuantity: 1,
        getPercentOff: 30,
        minEligibleQuantity: 2,
        scope: { type: 'categories', categories: ['TOPS'], productIds: [] },
      },
    }, 13000, 0, [
      { id: 'tee', priceCents: 4000, quantity: 2, category: 'TOPS' },
      { id: 'hat', priceCents: 5000, quantity: 1, category: 'ACCESSORIES' },
    ])).toMatchObject({
      discountAmount: 1200,
      eligibleQuantity: 2,
    })

    expect(buildDiscountApplication({
      id: 'disc_product',
      code: 'TEE30',
      type: 'buy_x_get_y',
      amount: 30,
      ruleConfig: {
        buyQuantity: 1,
        getQuantity: 1,
        getPercentOff: 30,
        minEligibleQuantity: 2,
        scope: { type: 'products', categories: [], productIds: ['tee'] },
      },
    }, 13000, 0, [
      { id: 'tee', priceCents: 4000, quantity: 2, category: 'TOPS' },
      { id: 'hat', priceCents: 5000, quantity: 1, category: 'ACCESSORIES' },
    ])).toMatchObject({
      discountAmount: 1200,
      eligibleQuantity: 2,
    })
  })

  it('caps buy/get discounts at the order subtotal', () => {
    expect(buildDiscountApplication({
      id: 'disc_free',
      code: '1FREE',
      type: 'buy_x_get_y',
      amount: 100,
      ruleConfig: {
        buyQuantity: 1,
        getQuantity: 2,
        getPercentOff: 100,
        minEligibleQuantity: 3,
        scope: { type: 'all', categories: [], productIds: [] },
      },
    }, 5000, 0, [
      { id: 'tee', priceCents: 4000, quantity: 3, category: 'TOPS' },
    ])).toMatchObject({
      discountAmount: 5000,
    })
  })
})
