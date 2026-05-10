type InventoryMovementParams = {
  productId: string
  variantId?: string | null
  orderId?: string | null
  changeAmount: number
  direction: 'increase' | 'decrease'
  reason: string
  actorType: 'admin' | 'system'
  actorId?: string | null
  snapshot?: Record<string, unknown> | null
}

export function sumVariantStock(variants: Array<{ stock_quantity?: number | null }>): number {
  return variants.reduce((total, variant) => total + Math.max(0, Number(variant.stock_quantity || 0)), 0)
}

export function distributeStockAcrossVariants(
  variants: Array<{ id: string; stock_quantity?: number | null }>,
  targetStock: number,
) {
  const count = variants.length
  const normalizedTarget = Math.max(0, Math.floor(Number(targetStock || 0)))

  if (count === 0) {
    return []
  }

  const baseStock = Math.floor(normalizedTarget / count)
  let remainder = normalizedTarget % count

  return variants.map((variant) => {
    const stockQuantity = baseStock + (remainder > 0 ? 1 : 0)
    if (remainder > 0) remainder -= 1

    return {
      id: variant.id,
      previousStock: Math.max(0, Number(variant.stock_quantity || 0)),
      stockQuantity,
    }
  })
}

export async function productHasVariants(db: D1Database, productId: string): Promise<boolean> {
  const row = await db.prepare('SELECT COUNT(*) as count FROM product_variants WHERE product_id = ?').bind(productId).first() as any
  return Number(row?.count || 0) > 0
}

export async function recalculateProductInventory(db: D1Database, productId: string) {
  const { results } = await db.prepare(
    'SELECT stock_quantity FROM product_variants WHERE product_id = ?'
  ).bind(productId).all() as { results: Array<{ stock_quantity?: number | null }> }

  const stockQuantity = sumVariantStock(results || [])
  await db.prepare(
    "UPDATE products SET stock_quantity = ?, in_stock = ?, updated_at = datetime('now') WHERE id = ?"
  ).bind(stockQuantity, stockQuantity > 0 ? 1 : 0, productId).run()

  return {
    stockQuantity,
    inStock: stockQuantity > 0,
  }
}

export async function recordInventoryMovement(db: D1Database, params: InventoryMovementParams) {
  await db.prepare(`
    INSERT INTO inventory_movements (
      id, product_id, variant_id, order_id, change_amount, direction, reason, actor_type, actor_id, snapshot, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `).bind(
    crypto.randomUUID(),
    params.productId,
    params.variantId || null,
    params.orderId || null,
    params.changeAmount,
    params.direction,
    params.reason,
    params.actorType,
    params.actorId || null,
    params.snapshot ? JSON.stringify(params.snapshot) : null,
  ).run()
}
