import { generateId } from './auth'
import { recalculateProductInventory, recordInventoryMovement } from './inventory'

export type ReservableOrderItem = {
  id: string
  variantId?: string | null
  name?: string
  quantity?: number | null
  color?: string | null
  size?: string | null
}

export const DEFAULT_ALLOWED_CHECKOUT_COUNTRIES = ['US']
export const INVENTORY_RESERVATION_WINDOW_MINUTES = 30

type WebhookState = 'processing' | 'processed' | 'failed'

function normalizeCountryCode(value: string) {
  return value.trim().toUpperCase()
}

export function parseAllowedCheckoutCountries(raw?: string | null) {
  if (!raw?.trim()) {
    return [...DEFAULT_ALLOWED_CHECKOUT_COUNTRIES]
  }

  const parsed = raw
    .split(',')
    .map((entry) => normalizeCountryCode(entry))
    .filter((entry) => /^[A-Z]{2}$/.test(entry))

  return parsed.length > 0 ? Array.from(new Set(parsed)) : [...DEFAULT_ALLOWED_CHECKOUT_COUNTRIES]
}

export function isStripeTaxEnabled(value?: string | null) {
  if (!value) return false
  return ['1', 'true', 'yes', 'enabled', 'on'].includes(value.trim().toLowerCase())
}

export function calculateRefundedStatus(totalAmountCents: number, refundedAmountCents: number) {
  if (refundedAmountCents <= 0) {
    return {
      orderStatus: 'paid',
      paymentStatus: 'paid',
    }
  }

  if (refundedAmountCents >= totalAmountCents) {
    return {
      orderStatus: 'refunded',
      paymentStatus: 'refunded',
    }
  }

  return {
    orderStatus: 'partially_refunded',
    paymentStatus: 'partially_refunded',
  }
}

export async function reserveInventoryForOrder(
  db: D1Database,
  orderId: string,
  orderNumber: string | null,
  items: ReservableOrderItem[],
  expiresAt: string,
) {
  const reservedReservationIds: string[] = []

  try {
    for (const item of items) {
      const quantity = Math.max(1, Number(item.quantity || 1))
      const reservationId = generateId('reservation')

      if (item.variantId) {
        const result = await db.prepare(`
          UPDATE product_variants
          SET stock_quantity = stock_quantity - ?,
              updated_at = datetime('now')
          WHERE id = ?
            AND stock_quantity >= ?
        `).bind(quantity, item.variantId, quantity).run()

        if (result.meta?.changes === 0) {
          throw new Error(`Unable to reserve inventory for ${item.name || 'item'}.`)
        }

        await db.prepare(`
          INSERT INTO inventory_reservations (
            id, order_id, product_id, variant_id, quantity, status, expires_at, metadata, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, datetime('now'), datetime('now'))
        `).bind(
          reservationId,
          orderId,
          item.id,
          item.variantId,
          quantity,
          expiresAt,
          JSON.stringify({ orderNumber, item }),
        ).run()

        await recordInventoryMovement(db, {
          productId: item.id,
          variantId: item.variantId,
          orderId,
          changeAmount: quantity,
          direction: 'decrease',
          reason: 'checkout_reserved',
          actorType: 'system',
          snapshot: { orderNumber, item },
        })

        await recalculateProductInventory(db, item.id)
        reservedReservationIds.push(reservationId)
        continue
      }

      const result = await db.prepare(`
        UPDATE products
        SET stock_quantity = stock_quantity - ?,
            in_stock = CASE WHEN stock_quantity - ? > 0 THEN 1 ELSE 0 END,
            updated_at = datetime('now')
        WHERE id = ?
          AND stock_quantity >= ?
      `).bind(quantity, quantity, item.id, quantity).run()

      if (result.meta?.changes === 0) {
        throw new Error(`Unable to reserve inventory for ${item.name || 'item'}.`)
      }

      await db.prepare(`
        INSERT INTO inventory_reservations (
          id, order_id, product_id, variant_id, quantity, status, expires_at, metadata, created_at, updated_at
        ) VALUES (?, ?, ?, NULL, ?, 'active', ?, ?, datetime('now'), datetime('now'))
      `).bind(
        reservationId,
        orderId,
        item.id,
        quantity,
        expiresAt,
        JSON.stringify({ orderNumber, item }),
      ).run()

      await recordInventoryMovement(db, {
        productId: item.id,
        orderId,
        changeAmount: quantity,
        direction: 'decrease',
        reason: 'checkout_reserved',
        actorType: 'system',
        snapshot: { orderNumber, item },
      })

      reservedReservationIds.push(reservationId)
    }

    return { success: true as const, reservedReservationIds }
  } catch (error) {
    await releaseInventoryReservations(db, orderId, 'checkout_reservation_released')
    return {
      success: false as const,
      reservedReservationIds,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export async function releaseInventoryReservations(
  db: D1Database,
  orderId: string,
  reason: 'checkout_reservation_released' | 'checkout_reservation_expired' | 'checkout_payment_failed',
  reservationStatus: 'released' | 'expired' = reason === 'checkout_reservation_expired' ? 'expired' : 'released',
) {
  const { results } = await db.prepare(`
    SELECT id, order_id, product_id, variant_id, quantity, status
    FROM inventory_reservations
    WHERE order_id = ?
      AND status = 'active'
    ORDER BY created_at ASC
  `).bind(orderId).all() as {
    results: Array<{
      id: string
      order_id: string
      product_id: string
      variant_id: string | null
      quantity: number
      status: string
    }>
  }

  for (const reservation of results || []) {
    const quantity = Math.max(1, Number(reservation.quantity || 1))
    if (reservation.variant_id) {
      await db.prepare(`
        UPDATE product_variants
        SET stock_quantity = stock_quantity + ?,
            updated_at = datetime('now')
        WHERE id = ?
      `).bind(quantity, reservation.variant_id).run()

      await recalculateProductInventory(db, reservation.product_id)
    } else {
      await db.prepare(`
        UPDATE products
        SET stock_quantity = stock_quantity + ?,
            in_stock = CASE WHEN stock_quantity + ? > 0 THEN 1 ELSE 0 END,
            updated_at = datetime('now')
        WHERE id = ?
      `).bind(quantity, quantity, reservation.product_id).run()
    }

    await db.prepare(`
      UPDATE inventory_reservations
      SET status = ?, released_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).bind(reservationStatus, reservation.id).run()

    await recordInventoryMovement(db, {
      productId: reservation.product_id,
      variantId: reservation.variant_id,
      orderId,
      changeAmount: quantity,
      direction: 'increase',
      reason,
      actorType: 'system',
      snapshot: { reservationId: reservation.id },
    })
  }

  if ((results || []).length > 0) {
    await db.prepare(`
      UPDATE orders
      SET reservation_released_at = datetime('now'),
          updated_at = datetime('now')
      WHERE id = ?
    `).bind(orderId).run()
  }

  return { releasedCount: results?.length || 0 }
}

export async function convertInventoryReservations(db: D1Database, orderId: string) {
  const result = await db.prepare(`
    UPDATE inventory_reservations
    SET status = 'converted',
        updated_at = datetime('now')
    WHERE order_id = ?
      AND status = 'active'
  `).bind(orderId).run()

  return Number(result.meta?.changes || 0)
}

export async function findOrderByPaymentReference(
  db: D1Database,
  references: {
    orderId?: string | null
    sessionId?: string | null
    paymentIntentId?: string | null
    chargeId?: string | null
  },
) {
  if (references.orderId) {
    const order = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(references.orderId).first()
    if (order) return order as any
  }

  if (references.sessionId) {
    const order = await db.prepare('SELECT * FROM orders WHERE stripe_session_id = ?').bind(references.sessionId).first()
    if (order) return order as any
  }

  if (references.paymentIntentId) {
    const order = await db.prepare('SELECT * FROM orders WHERE stripe_payment_intent = ?').bind(references.paymentIntentId).first()
    if (order) return order as any
  }

  if (references.chargeId) {
    const order = await db.prepare('SELECT * FROM orders WHERE stripe_charge_id = ?').bind(references.chargeId).first()
    if (order) return order as any
  }

  return null
}

export async function beginWebhookProcessing(db: D1Database, event: { id: string; type: string; payload: unknown }) {
  const existing = await db.prepare(`
    SELECT id, processing_status, processed_at, retry_count
    FROM stripe_webhook_events
    WHERE id = ?
    LIMIT 1
  `).bind(event.id).first() as {
    id: string
    processing_status: WebhookState
    processed_at: string | null
    retry_count: number | null
  } | null

  if (!existing) {
    await db.prepare(`
      INSERT INTO stripe_webhook_events (
        id, event_type, processing_status, payload, received_at, retry_count
      ) VALUES (?, ?, 'processing', ?, datetime('now'), 0)
    `).bind(event.id, event.type, JSON.stringify(event.payload ?? null)).run()
    return { shouldProcess: true, retryCount: 0 }
  }

  if (existing.processed_at) {
    return { shouldProcess: false, retryCount: Number(existing.retry_count || 0) }
  }

  const retryCount = Number(existing.retry_count || 0) + 1
  await db.prepare(`
    UPDATE stripe_webhook_events
    SET event_type = ?,
        processing_status = 'processing',
        payload = ?,
        received_at = datetime('now'),
        retry_count = ?,
        last_error = NULL
    WHERE id = ?
  `).bind(event.type, JSON.stringify(event.payload ?? null), retryCount, event.id).run()

  return { shouldProcess: true, retryCount }
}

export async function completeWebhookProcessing(db: D1Database, eventId: string) {
  await db.prepare(`
    UPDATE stripe_webhook_events
    SET processing_status = 'processed',
        processed_at = datetime('now'),
        last_error = NULL
    WHERE id = ?
  `).bind(eventId).run()
}

export async function failWebhookProcessing(db: D1Database, eventId: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  await db.prepare(`
    UPDATE stripe_webhook_events
    SET processing_status = 'failed',
        last_error = ?,
        processed_at = NULL
    WHERE id = ?
  `).bind(message.slice(0, 1000), eventId).run()
}
