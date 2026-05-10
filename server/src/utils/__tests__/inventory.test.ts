import { describe, expect, it } from 'vitest'
import { distributeStockAcrossVariants, sumVariantStock } from '../inventory'

describe('inventory utils', () => {
  it('sums non-negative variant stock quantities', () => {
    expect(sumVariantStock([
      { stock_quantity: 4 },
      { stock_quantity: 0 },
      { stock_quantity: -3 },
      { stock_quantity: null },
      {},
    ])).toBe(4)
  })

  it('distributes target stock evenly across variants', () => {
    expect(distributeStockAcrossVariants([
      { id: 'a', stock_quantity: 2 },
      { id: 'b', stock_quantity: 1 },
      { id: 'c', stock_quantity: 0 },
    ], 8)).toEqual([
      { id: 'a', previousStock: 2, stockQuantity: 3 },
      { id: 'b', previousStock: 1, stockQuantity: 3 },
      { id: 'c', previousStock: 0, stockQuantity: 2 },
    ])
  })
})
