import { Hono } from 'hono'
import Stripe from 'stripe'
import { z } from 'zod'
import { generateId, generateOrderNumber } from '../utils/auth'
import {
  beginWebhookProcessing,
  calculateRefundedStatus,
  completeWebhookProcessing,
  convertInventoryReservations,
  failWebhookProcessing,
  findOrderByPaymentReference,
  INVENTORY_RESERVATION_WINDOW_MINUTES,
  isStripeTaxEnabled,
  parseAllowedCheckoutCountries,
  releaseInventoryReservations,
  reserveInventoryForOrder,
} from '../utils/checkout'
import type { AppEnv } from '../types/app'
import { recalculateProductInventory, recordInventoryMovement } from '../utils/inventory'
import { getCustomerOrderNote, parseOrderItems, parseOrderMetadata, parseStoredShippingAddress } from '../utils/orders'
import {
  buildDiscountApplication,
  getDiscountApplicationError,
  type DiscountApplication,
  type DiscountCartItem,
} from '../utils/discounts'
import { normalizeCountryCode, shippingRateMatchesCountry } from '../utils/shipping'
import { sanitizePlainText } from '../utils/text'
import { sendOrderReceiptEmails } from '../utils/orderEmails'
import { handleServiceRequestPaymentSuccess } from './serviceRequests'
import {
  applyClientContextToCheckoutSession,
  clientContextSchema,
  type ClientContext,
  resolveClientRedirectTargets,
} from '../utils/mobileRedirects'

type CartItem = {
  id: string
  variantId?: string
  name: string
  price: number
  quantity: number
  image?: string
  size?: string
  color?: string
  category?: string | null
}

type DiscountSnapshot = DiscountApplication

const MAX_CHECKOUT_QUANTITY_PER_ITEM = 10
const MAX_CHECKOUT_TOTAL_QUANTITY = 30

const checkoutItemSchema = z.object({
  id: z.string().trim().min(1),
  variantId: z.string().trim().min(1).optional(),
  name: z.string().optional(),
  price: z.number().optional(),
  quantity: z.number().int().min(1).max(MAX_CHECKOUT_QUANTITY_PER_ITEM),
  image: z.string().url().optional(),
  size: z.string().max(40).optional(),
  color: z.string().max(80).optional(),
})

type ShippingRateRecord = {
  id: string
  region_name: string
  display_name: string
  price_cents: number
  min_days: number | null
  max_days: number | null
  country_codes: string
  active: number
}

type OrderRecord = {
  id: string
  order_number: string | null
  stripe_session_id: string | null
  stripe_payment_intent: string | null
  stripe_charge_id: string | null
  customer_email: string | null
  customer_name: string | null
  shipping_address: string | null
  status: string
  payment_status: string | null
  total_amount: number
  items: string
  notes: string | null
  metadata: string | null
  tax_snapshot: string | null
  paid_at: string | null
  inventory_deducted_at: string | null
  reservation_expires_at: string | null
  reservation_released_at: string | null
  discount_snapshot: string | null
  selected_shipping_rate_snapshot: string | null
  fulfillment_hold_reason: string | null
  refunded_amount_cents: number | null
  last_webhook_event_id: string | null
  created_at: string
  updated_at: string
  currency?: string | null
}

export const checkoutRoutes = new Hono<AppEnv>()
const checkoutEmailSchema = z.string().trim().email().max(255)

function getStripe(secretKey: string) {
  return new Stripe(secretKey, {
    apiVersion: '2024-09-30.acacia' as any,
  })
}

function stringifyJson(value: unknown): string | null {
  return value === undefined ? null : JSON.stringify(value)
}

function getSessionShippingDetails(session: Stripe.Checkout.Session, paymentIntent?: Stripe.PaymentIntent | null) {
  return session.collected_information?.shipping_details
    || (session as Stripe.Checkout.Session & { shipping_details?: Stripe.Checkout.Session.CollectedInformation.ShippingDetails | null }).shipping_details
    || paymentIntent?.shipping
    || null
}

function getSessionCustomFieldValue(session: Stripe.Checkout.Session, key: string) {
  const field = session.custom_fields?.find((entry) => entry.key === key)
  if (!field) {
    return null
  }

  if (field.type === 'text') {
    return field.text?.value || null
  }

  if (field.type === 'numeric') {
    return field.numeric?.value || null
  }

  if (field.type === 'dropdown') {
    return field.dropdown?.value || null
  }

  return null
}

async function resolveAllowedCheckoutCountries(db: D1Database, shippingCountry: string) {
  const selectedCountry = normalizeCountryCode(shippingCountry)

  const { results } = await db.prepare(`
    SELECT country_codes
    FROM shipping_rates
    WHERE active = 1
  `).all() as { results: Array<{ country_codes: string }> }

  const codes = new Set<string>()
  let includesGlobalRate = false

  for (const rate of results || []) {
    const raw = rate.country_codes || ''
    if (!raw.trim()) continue

    if (raw.trim() === '*') {
      includesGlobalRate = true
      continue
    }

    raw.split(',').forEach((code) => {
      const normalized = normalizeCountryCode(code)
      if (/^[A-Z]{2}$/.test(normalized)) {
        codes.add(normalized)
      }
    })
  }

  if (includesGlobalRate && /^[A-Z]{2}$/.test(selectedCountry)) {
    codes.add(selectedCountry)
  }

  if (codes.size === 0) {
    return [selectedCountry || 'US']
  }

  return Array.from(codes).sort((left, right) => left.localeCompare(right))
}

function getReservationExpiry() {
  const reservationExpiresAtMs = Date.now() + INVENTORY_RESERVATION_WINDOW_MINUTES * 60 * 1000
  return {
    reservationExpiresAt: new Date(reservationExpiresAtMs).toISOString(),
    reservationExpiresAtUnix: Math.floor(reservationExpiresAtMs / 1000),
  }
}

async function resolveDiscountSnapshot(
  db: D1Database,
  discountCode: string | undefined,
  subtotalAmount: number,
  shippingAmountCents = 0,
  cartItems: DiscountCartItem[] = [],
): Promise<DiscountSnapshot | null> {
  if (!discountCode) {
    return null
  }

  const discount = await db.prepare(`
    SELECT * FROM discount_codes
    WHERE UPPER(code) = UPPER(?) AND active = 1
  `).bind(discountCode.trim()).first() as any

  if (!discount) {
    throw new Error('Invalid discount code')
  }

  if (discount.expires_at && new Date(discount.expires_at) < new Date()) {
    throw new Error('Discount code has expired')
  }

  if (discount.max_uses && discount.used_count >= discount.max_uses) {
    throw new Error('Discount code usage limit reached')
  }

  if (discount.min_order_amount && subtotalAmount < discount.min_order_amount) {
    throw new Error(`Minimum order of $${(discount.min_order_amount / 100).toFixed(2)} required`)
  }

  const application = buildDiscountApplication({
    id: discount.id,
    code: discount.code,
    type: discount.type,
    amount: Number(discount.amount || 0),
    rule_config: discount.rule_config || null,
  }, subtotalAmount, shippingAmountCents, cartItems)

  const applicationError = getDiscountApplicationError(application)
  if (applicationError) {
    throw new Error(applicationError)
  }

  return application
}

async function reserveDiscountUsage(db: D1Database, discountSnapshot: DiscountSnapshot | null) {
  if (!discountSnapshot?.id) {
    return false
  }

  const result = await db.prepare(`
    UPDATE discount_codes
    SET used_count = used_count + 1,
        updated_at = datetime('now')
    WHERE id = ?
      AND active = 1
      AND (max_uses IS NULL OR max_uses = 0 OR used_count < max_uses)
  `).bind(discountSnapshot.id).run()

  if (Number(result.meta?.changes || 0) === 0) {
    throw new Error('Discount code usage limit reached')
  }

  return true
}

async function releaseDiscountUsage(db: D1Database, discountId?: string | null) {
  if (!discountId) {
    return
  }

  await db.prepare(`
    UPDATE discount_codes
    SET used_count = MAX(used_count - 1, 0),
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(discountId).run()
}

function getReservedDiscountId(order: OrderRecord) {
  if (!order.discount_snapshot) {
    return null
  }

  const metadata = parseOrderMetadata(order.metadata) || {}
  if (metadata.discountUsageReserved !== true) {
    return null
  }

  try {
    const snapshot = JSON.parse(order.discount_snapshot) as DiscountSnapshot
    return snapshot.id || null
  } catch {
    return null
  }
}

async function resolveValidatedShippingRate(db: D1Database, shippingRateId: string, shippingCountry: string) {
  const rate = await db.prepare(
    `SELECT id, region_name, display_name, price_cents, min_days, max_days, country_codes, active
     FROM shipping_rates
     WHERE id = ?`
  ).bind(shippingRateId).first() as ShippingRateRecord | null

  if (!rate || rate.active !== 1) {
    throw new Error('Selected shipping option is not available')
  }

  if (!shippingRateMatchesCountry(rate.country_codes, shippingCountry)) {
    throw new Error('Selected shipping option is not valid for that country')
  }

  return rate
}

async function retrievePaymentIntentDetails(stripe: Stripe, paymentIntentId?: string | null) {
  if (!paymentIntentId) {
    return null
  }

  try {
    return await stripe.paymentIntents.retrieve(paymentIntentId)
  } catch (error) {
    console.error('Failed to retrieve Stripe payment intent:', error)
    return null
  }
}

async function fallbackDeductInventoryForOrder(db: D1Database, order: OrderRecord) {
  const items = parseOrderItems(order.items)
  const oversoldItems: string[] = []

  for (const item of items) {
    const quantity = Math.max(1, Number(item.quantity || 1))
    if (item.variantId) {
      const result = await db.prepare(`
        UPDATE product_variants
        SET stock_quantity = stock_quantity - ?,
            updated_at = datetime('now')
        WHERE id = ?
          AND stock_quantity >= ?
      `).bind(quantity, item.variantId, quantity).run()

      if (result.meta?.changes === 0) {
        oversoldItems.push(`${item.name || 'Item'} (${item.color || ''}${item.color && item.size ? '/' : ''}${item.size || ''})`.trim())
      } else if (item.id) {
        await recordInventoryMovement(db, {
          productId: item.id,
          variantId: item.variantId,
          orderId: order.id,
          changeAmount: quantity,
          direction: 'decrease',
          reason: 'checkout_paid',
          actorType: 'system',
          snapshot: { orderNumber: order.order_number, item },
        })
        await recalculateProductInventory(db, item.id)
      }
      continue
    }

    if (!item.id) {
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
      oversoldItems.push(item.name || 'Item')
    } else {
      await recordInventoryMovement(db, {
        productId: item.id,
        orderId: order.id,
        changeAmount: quantity,
        direction: 'decrease',
        reason: 'checkout_paid',
        actorType: 'system',
        snapshot: { orderNumber: order.order_number, item },
      })
    }
  }

  return oversoldItems
}

async function syncOrderRefundTotals(db: D1Database, orderId: string) {
  const refundSummary = await db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN status = 'succeeded' THEN amount_cents ELSE 0 END), 0) as total_refunded,
      COALESCE(SUM(CASE WHEN status IN ('pending', 'requires_action') THEN 1 ELSE 0 END), 0) as pending_refunds
    FROM order_refunds
    WHERE order_id = ?
  `).bind(orderId).first() as {
    total_refunded: number | null
    pending_refunds: number | null
  } | null

  return {
    totalRefundedCents: Number(refundSummary?.total_refunded || 0),
    hasPendingRefund: Number(refundSummary?.pending_refunds || 0) > 0,
  }
}

async function upsertRefundRecord(
  db: D1Database,
  order: OrderRecord,
  refund: Pick<Stripe.Refund, 'id' | 'status' | 'amount' | 'currency' | 'charge' | 'reason' | 'metadata'>,
  initiatedBy?: string | null,
) {
  await db.prepare(`
    INSERT INTO order_refunds (
      id, order_id, stripe_refund_id, stripe_charge_id, amount_cents, currency, status, reason, initiated_by, metadata, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    ON CONFLICT(stripe_refund_id) DO UPDATE SET
      stripe_charge_id = excluded.stripe_charge_id,
      amount_cents = excluded.amount_cents,
      currency = excluded.currency,
      status = excluded.status,
      reason = excluded.reason,
      initiated_by = COALESCE(excluded.initiated_by, order_refunds.initiated_by),
      metadata = excluded.metadata,
      updated_at = datetime('now')
  `).bind(
    generateId('refund'),
    order.id,
    refund.id,
    typeof refund.charge === 'string' ? refund.charge : order.stripe_charge_id,
    refund.amount,
    refund.currency || order.currency || 'usd',
    refund.status || 'pending',
    refund.reason || null,
    initiatedBy || null,
    JSON.stringify(refund.metadata || null),
  ).run()
}

async function upsertDisputeRecord(
  db: D1Database,
  order: OrderRecord,
  dispute: Stripe.Dispute,
  metadata: Record<string, unknown>,
) {
  const evidenceDueBy = dispute.evidence_details?.due_by
    ? new Date(dispute.evidence_details.due_by * 1000).toISOString()
    : null

  await db.prepare(`
    INSERT INTO order_disputes (
      id, order_id, stripe_dispute_id, stripe_charge_id, amount_cents, currency, status, reason, evidence_due_by, metadata, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    ON CONFLICT(stripe_dispute_id) DO UPDATE SET
      stripe_charge_id = excluded.stripe_charge_id,
      amount_cents = excluded.amount_cents,
      currency = excluded.currency,
      status = excluded.status,
      reason = excluded.reason,
      evidence_due_by = excluded.evidence_due_by,
      metadata = excluded.metadata,
      updated_at = datetime('now')
  `).bind(
    generateId('dispute'),
    order.id,
    dispute.id,
    typeof dispute.charge === 'string' ? dispute.charge : order.stripe_charge_id,
    dispute.amount,
    dispute.currency || order.currency || 'usd',
    dispute.status,
    dispute.reason || null,
    evidenceDueBy,
    JSON.stringify(metadata),
  ).run()
}

async function applyRefundState(db: D1Database, order: OrderRecord, eventId: string, refundedAmountCents: number) {
  const refundState = calculateRefundedStatus(Number(order.total_amount || 0), refundedAmountCents)
  const nextStatus = refundState.orderStatus === 'refunded' ? 'refunded' : 'partially_refunded'

  await db.prepare(`
    UPDATE orders
    SET status = ?,
        payment_status = ?,
        refunded_amount_cents = ?,
        last_webhook_event_id = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(nextStatus, refundState.paymentStatus, refundedAmountCents, eventId, order.id).run()
}

async function revertRefundStateIfNeeded(db: D1Database, order: OrderRecord, eventId: string) {
  const nextStatus = order.status === 'refunded' || order.status === 'partially_refunded' ? 'paid' : order.status
  const nextPaymentStatus = order.payment_status === 'refunded' || order.payment_status === 'partially_refunded'
    ? 'paid'
    : order.payment_status || 'paid'

  await db.prepare(`
    UPDATE orders
    SET status = ?,
        payment_status = ?,
        refunded_amount_cents = 0,
        last_webhook_event_id = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(nextStatus, nextPaymentStatus, eventId, order.id).run()
}

async function handleCompletedCheckoutSession(c: { env: AppEnv['Bindings'] }, stripe: Stripe, session: Stripe.Checkout.Session, eventId: string) {
  const serviceRequestId = session.metadata?.service_request_id
  if (serviceRequestId) {
    await handleServiceRequestPaymentSuccess(c.env as any, session)
    return
  }

  const order = await findOrderByPaymentReference(c.env.DB, {
    orderId: session.metadata?.order_id,
    sessionId: session.id,
    paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
  }) as OrderRecord | null

  if (!order) {
    return
  }

  const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : order.stripe_payment_intent
  const paymentIntent = await retrievePaymentIntentDetails(stripe, paymentIntentId)
  const stripeChargeId = typeof paymentIntent?.latest_charge === 'string'
    ? paymentIntent.latest_charge
    : paymentIntent?.latest_charge?.id || order.stripe_charge_id
  const shippingDetails = getSessionShippingDetails(session, paymentIntent)
  const shippingCountry = normalizeCountryCode(shippingDetails?.address?.country || session.metadata?.shipping_country || 'US')
  const sessionShippingAddress = shippingDetails ? JSON.stringify(shippingDetails) : null
  const customerNote = sanitizePlainText(
    getSessionCustomFieldValue(session, 'ordernote')
      || paymentIntent?.metadata?.customer_note
      || getCustomerOrderNote(order.metadata),
    500,
  )
  const mergedMetadata = {
    ...(parseOrderMetadata(order.metadata) || {}),
    shippingCountry,
    ...(customerNote ? { note: customerNote, customerNote } : {}),
  }
  const shippingSnapshot = order.selected_shipping_rate_snapshot ? JSON.parse(order.selected_shipping_rate_snapshot) : null
  const holdReason = shippingSnapshot?.countryCodes && shippingCountry && !shippingRateMatchesCountry(shippingSnapshot.countryCodes, shippingCountry)
    ? 'Shipping country does not match the selected shipping option.'
    : null

  await c.env.DB.prepare(`
    UPDATE orders
    SET status = CASE WHEN status IN ('pending', 'failed', 'cancelled') THEN 'paid' ELSE status END,
        payment_status = 'paid',
        stripe_payment_intent = COALESCE(?, stripe_payment_intent),
        stripe_charge_id = COALESCE(?, stripe_charge_id),
        customer_email = COALESCE(?, customer_email),
        customer_name = COALESCE(?, customer_name),
        shipping_address = COALESCE(?, shipping_address),
        metadata = COALESCE(?, metadata),
        paid_at = COALESCE(paid_at, datetime('now')),
        tax_snapshot = COALESCE(?, tax_snapshot),
        fulfillment_hold_reason = ?,
        last_webhook_event_id = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(
    paymentIntentId || null,
    stripeChargeId || null,
    session.customer_details?.email || null,
    session.customer_details?.name || shippingDetails?.name || null,
    sessionShippingAddress,
    stringifyJson(mergedMetadata),
    stringifyJson(session.total_details || null),
    holdReason,
    eventId,
    order.id,
  ).run()

  const convertedReservations = await convertInventoryReservations(c.env.DB, order.id)
  if (!order.inventory_deducted_at && convertedReservations === 0) {
    const oversoldItems = await fallbackDeductInventoryForOrder(c.env.DB, order)
    await c.env.DB.prepare(`
      UPDATE orders
      SET inventory_deducted_at = datetime('now'),
          notes = CASE
            WHEN ? IS NULL THEN notes
            WHEN notes IS NULL OR notes = '' THEN ?
            ELSE notes || ' | ' || ?
          END,
          fulfillment_hold_reason = CASE WHEN ? IS NULL THEN fulfillment_hold_reason ELSE ? END,
          updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      oversoldItems.length > 0 ? `OVERSOLD ALERT: ${oversoldItems.join(', ')}` : null,
      oversoldItems.length > 0 ? `OVERSOLD ALERT: ${oversoldItems.join(', ')}` : null,
      oversoldItems.length > 0 ? `OVERSOLD ALERT: ${oversoldItems.join(', ')}` : null,
      oversoldItems.length > 0 ? 'Inventory mismatch detected during payment capture.' : null,
      oversoldItems.length > 0 ? 'Inventory mismatch detected during payment capture.' : null,
      order.id,
    ).run()
  } else {
    await c.env.DB.prepare(`
      UPDATE orders
      SET inventory_deducted_at = COALESCE(inventory_deducted_at, datetime('now')),
          updated_at = datetime('now')
      WHERE id = ?
    `).bind(order.id).run()
  }

  if (!order.paid_at && order.discount_snapshot) {
    try {
      const discountSnapshot = JSON.parse(order.discount_snapshot) as DiscountSnapshot
      const metadata = parseOrderMetadata(order.metadata) || {}
      if (metadata.discountUsageReserved !== true) {
        await reserveDiscountUsage(c.env.DB, discountSnapshot)
        await c.env.DB.prepare(`
          UPDATE orders
          SET metadata = ?,
              updated_at = datetime('now')
          WHERE id = ?
        `).bind(
          JSON.stringify({ ...metadata, discountUsageReserved: true }),
          order.id,
        ).run()
      }
    } catch (discountError) {
      console.error('Failed to record discount usage:', discountError)
      await c.env.DB.prepare(`
        UPDATE orders
        SET fulfillment_hold_reason = COALESCE(fulfillment_hold_reason, 'Discount usage limit could not be confirmed.'),
            updated_at = datetime('now')
        WHERE id = ?
      `).bind(order.id).run()
    }
  }

  if (!order.paid_at) {
    try {
      const refreshedOrder = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(order.id).first() as OrderRecord | null
      if (refreshedOrder) {
        await sendOrderReceiptEmails(c.env, refreshedOrder, {
          customerEmail: session.customer_details?.email || null,
          customerName: session.customer_details?.name || null,
          amountTotalCents: session.amount_total || null,
          emailType: 'order_receipt',
          metadata: {
            source: 'checkout.session.completed',
            stripeSessionId: session.id,
            webhookEventId: eventId,
          },
        })
      }
    } catch (emailError) {
      console.error('Failed to send order confirmation email:', emailError)
    }
  }
}

async function handleExpiredCheckoutSession(c: { env: AppEnv['Bindings'] }, session: Stripe.Checkout.Session, eventId: string) {
  const order = await findOrderByPaymentReference(c.env.DB, {
    orderId: session.metadata?.order_id,
    sessionId: session.id,
    paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
  }) as OrderRecord | null

  if (!order || order.payment_status === 'paid') {
    return
  }

  await releaseInventoryReservations(c.env.DB, order.id, 'checkout_reservation_expired', 'expired')
  await releaseDiscountUsage(c.env.DB, getReservedDiscountId(order))
  await c.env.DB.prepare(`
    UPDATE orders
    SET status = CASE WHEN status = 'pending' THEN 'cancelled' ELSE status END,
        payment_status = CASE WHEN payment_status = 'paid' THEN payment_status ELSE 'cancelled' END,
        notes = CASE
          WHEN notes IS NULL OR notes = '' THEN 'Checkout session expired before payment completion.'
          ELSE notes || ' | Checkout session expired before payment completion.'
        END,
        last_webhook_event_id = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(eventId, order.id).run()
}

async function handlePaymentIntentFailure(c: { env: AppEnv['Bindings'] }, paymentIntent: Stripe.PaymentIntent, eventId: string) {
  const order = await findOrderByPaymentReference(c.env.DB, {
    paymentIntentId: paymentIntent.id,
  }) as OrderRecord | null

  if (!order) {
    return
  }

  await releaseInventoryReservations(c.env.DB, order.id, 'checkout_payment_failed')
  await releaseDiscountUsage(c.env.DB, getReservedDiscountId(order))
  await c.env.DB.prepare(`
    UPDATE orders
    SET status = 'failed',
        payment_status = 'failed',
        notes = CASE
          WHEN notes IS NULL OR notes = '' THEN ?
          ELSE notes || ' | ' || ?
        END,
        last_webhook_event_id = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(
    `Payment failed: ${paymentIntent.last_payment_error?.message || 'Unknown error'}`,
    `Payment failed: ${paymentIntent.last_payment_error?.message || 'Unknown error'}`,
    eventId,
    order.id,
  ).run()
}

async function handleChargeRefunded(c: { env: AppEnv['Bindings'] }, charge: Stripe.Charge, eventId: string) {
  const order = await findOrderByPaymentReference(c.env.DB, {
    paymentIntentId: typeof charge.payment_intent === 'string' ? charge.payment_intent : null,
    chargeId: charge.id,
  }) as OrderRecord | null

  if (!order) {
    return
  }

  for (const refund of charge.refunds?.data || []) {
    await upsertRefundRecord(c.env.DB, order, refund)
  }

  const refundSummary = await syncOrderRefundTotals(c.env.DB, order.id)
  const refundedAmountCents = Math.max(Number(charge.amount_refunded || 0), refundSummary.totalRefundedCents)
  if (refundedAmountCents > 0) {
    await applyRefundState(c.env.DB, order, eventId, refundedAmountCents)
  }
}

async function handleRefundUpdated(c: { env: AppEnv['Bindings'] }, stripe: Stripe, refund: Stripe.Refund, eventId: string) {
  let order = await findOrderByPaymentReference(c.env.DB, {
    chargeId: typeof refund.charge === 'string' ? refund.charge : null,
  }) as OrderRecord | null

  if (!order && typeof refund.charge === 'string') {
    try {
      const charge = await stripe.charges.retrieve(refund.charge)
      order = await findOrderByPaymentReference(c.env.DB, {
        chargeId: charge.id,
        paymentIntentId: typeof charge.payment_intent === 'string' ? charge.payment_intent : null,
      }) as OrderRecord | null
    } catch (error) {
      console.error('Failed to retrieve charge for refund update:', error)
    }
  }

  if (!order) {
    return
  }

  await upsertRefundRecord(c.env.DB, order, refund)
  const refundSummary = await syncOrderRefundTotals(c.env.DB, order.id)
  if (refundSummary.totalRefundedCents > 0) {
    await applyRefundState(c.env.DB, order, eventId, refundSummary.totalRefundedCents)
    return
  }

  if (!refundSummary.hasPendingRefund) {
    await revertRefundStateIfNeeded(c.env.DB, order, eventId)
  }
}

async function handleChargeDisputeCreated(c: { env: AppEnv['Bindings'] }, dispute: Stripe.Dispute, eventId: string) {
  const order = await findOrderByPaymentReference(c.env.DB, {
    chargeId: typeof dispute.charge === 'string' ? dispute.charge : null,
  }) as OrderRecord | null

  if (!order) {
    return
  }

  await upsertDisputeRecord(c.env.DB, order, dispute, {
    previousStatus: order.status,
    previousPaymentStatus: order.payment_status || 'paid',
  })

  await c.env.DB.prepare(`
    UPDATE orders
    SET status = 'disputed',
        payment_status = 'disputed',
        fulfillment_hold_reason = COALESCE(fulfillment_hold_reason, 'Charge dispute opened in Stripe.'),
        last_webhook_event_id = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(eventId, order.id).run()
}

async function handleChargeDisputeClosed(c: { env: AppEnv['Bindings'] }, dispute: Stripe.Dispute, eventId: string) {
  const order = await findOrderByPaymentReference(c.env.DB, {
    chargeId: typeof dispute.charge === 'string' ? dispute.charge : null,
  }) as OrderRecord | null

  if (!order) {
    return
  }

  const existingDispute = await c.env.DB.prepare(`
    SELECT metadata
    FROM order_disputes
    WHERE stripe_dispute_id = ?
    LIMIT 1
  `).bind(dispute.id).first() as { metadata: string | null } | null

  let metadata: Record<string, unknown> = {}
  if (existingDispute?.metadata) {
    try {
      metadata = JSON.parse(existingDispute.metadata) as Record<string, unknown>
    } catch {}
  }

  await upsertDisputeRecord(c.env.DB, order, dispute, metadata)

  if (dispute.status === 'lost') {
    const refundedAmountCents = Math.max(Number(order.refunded_amount_cents || 0), Number(dispute.amount || 0))
    await applyRefundState(c.env.DB, order, eventId, refundedAmountCents)
    return
  }

  const refundSummary = await syncOrderRefundTotals(c.env.DB, order.id)
  if (refundSummary.totalRefundedCents > 0) {
    await applyRefundState(c.env.DB, order, eventId, refundSummary.totalRefundedCents)
    return
  }

  const previousStatus = typeof metadata.previousStatus === 'string' ? metadata.previousStatus : 'paid'
  const previousPaymentStatus = typeof metadata.previousPaymentStatus === 'string' ? metadata.previousPaymentStatus : 'paid'
  await c.env.DB.prepare(`
    UPDATE orders
    SET status = CASE WHEN status = 'disputed' THEN ? ELSE status END,
        payment_status = CASE WHEN payment_status = 'disputed' THEN ? ELSE payment_status END,
        fulfillment_hold_reason = CASE
          WHEN fulfillment_hold_reason = 'Charge dispute opened in Stripe.' THEN NULL
          ELSE fulfillment_hold_reason
        END,
        last_webhook_event_id = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(previousStatus, previousPaymentStatus, eventId, order.id).run()
}

// POST /checkout/create-session - Create a Stripe Checkout Session
checkoutRoutes.post('/create-session', async (c) => {
  let orderId: string | null = null
  let reservedDiscountId: string | null = null

  try {
    const body = await c.req.json()
    const {
      items,
      customerEmail,
      customerNote,
      discountCode,
      shippingRateId,
      shippingCountry,
      clientContext: rawClientContext,
    } = body as {
      items: CartItem[]
      customerEmail?: string
      customerNote?: string
      discountCode?: string
      shippingRateId?: string
      shippingCountry?: string
      clientContext?: ClientContext
    }

    const clientContextResult = clientContextSchema.safeParse(rawClientContext)
    if (!clientContextResult.success) {
      return c.json({ success: false, error: 'Invalid client context.', details: clientContextResult.error.errors }, 400)
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return c.json({ success: false, error: 'Cart is empty' }, 400)
    }

    const itemResult = z.array(checkoutItemSchema).safeParse(items)
    if (!itemResult.success) {
      return c.json({
        success: false,
        error: `Each cart item must have a valid product and quantity from 1 to ${MAX_CHECKOUT_QUANTITY_PER_ITEM}.`,
        details: itemResult.error.errors,
      }, 400)
    }

    const checkoutItems = itemResult.data
    const totalQuantity = checkoutItems.reduce((sum, item) => sum + item.quantity, 0)
    if (totalQuantity > MAX_CHECKOUT_TOTAL_QUANTITY) {
      return c.json({
        success: false,
        error: `Cart quantity is too large. Maximum ${MAX_CHECKOUT_TOTAL_QUANTITY} items per checkout.`,
      }, 400)
    }

    if (!shippingRateId || !shippingCountry) {
      return c.json({ success: false, error: 'Shipping option and country are required' }, 400)
    }

    const normalizedShippingCountry = normalizeCountryCode(shippingCountry)
    const allowedCountries = await resolveAllowedCheckoutCountries(c.env.DB, normalizedShippingCountry)
    if (!allowedCountries.includes(normalizedShippingCountry)) {
      return c.json({
        success: false,
        error: 'Shipping to that destination is not currently available.',
      }, 400)
    }

    const validatedItems: CartItem[] = []
    for (const item of checkoutItems) {
      const product = await c.env.DB.prepare(
        'SELECT id, name, price, category, stock_quantity, in_stock FROM products WHERE id = ? AND deleted_at IS NULL'
      ).bind(item.id).first() as any

      if (!product) {
        return c.json({ success: false, error: `Product not found: ${item.name}` }, 400)
      }

      const variantCountRow = await c.env.DB.prepare(
        'SELECT COUNT(*) as count FROM product_variants WHERE product_id = ?'
      ).bind(item.id).first() as any
      const hasVariants = Number(variantCountRow?.count || 0) > 0

      if (hasVariants && !item.variantId) {
        return c.json({ success: false, error: `Please select a valid variant for ${product.name}` }, 400)
      }

      if (item.variantId) {
        const variant = await c.env.DB.prepare(
          'SELECT id, stock_quantity, color, size, image_url FROM product_variants WHERE id = ? AND product_id = ?'
        ).bind(item.variantId, item.id).first() as any

        if (!variant) {
          return c.json({ success: false, error: `Variant not found for ${product.name}` }, 400)
        }

        if (Number(variant.stock_quantity || 0) < item.quantity) {
          return c.json({
            success: false,
            error: `Insufficient stock for ${product.name} (${variant.color}/${variant.size}). Available: ${variant.stock_quantity}`,
          }, 400)
        }

        validatedItems.push({
          id: item.id,
          variantId: item.variantId,
          name: product.name,
          price: Number(product.price),
          quantity: item.quantity,
          image: variant.image_url || item.image,
          size: variant.size,
          color: variant.color,
          category: product.category,
        })
        continue
      }

      if (Number(product.stock_quantity || 0) < item.quantity || Number(product.in_stock || 0) !== 1) {
        return c.json({
          success: false,
          error: `Insufficient stock for ${product.name}. Available: ${product.stock_quantity}`,
        }, 400)
      }

      validatedItems.push({
        id: item.id,
        name: product.name,
        price: Number(product.price),
        quantity: item.quantity,
        image: item.image,
        size: item.size,
        color: item.color,
        category: product.category,
      })
    }

    const customerEmailResult = checkoutEmailSchema.safeParse(customerEmail)
    if (!customerEmailResult.success) {
      return c.json({ success: false, error: 'A valid email address is required.' }, 400)
    }
    const sanitizedCustomerEmail = customerEmailResult.data.toLowerCase()

    const subtotalAmount = validatedItems.reduce((sum, item) => sum + Math.round(item.price * item.quantity * 100), 0)
    const shippingRate = await resolveValidatedShippingRate(c.env.DB, shippingRateId, normalizedShippingCountry)
    const baseShippingAmountCents = Number(shippingRate.price_cents || 0)
    const discountSnapshot = await resolveDiscountSnapshot(
      c.env.DB,
      discountCode,
      subtotalAmount,
      baseShippingAmountCents,
      validatedItems,
    )
    if (await reserveDiscountUsage(c.env.DB, discountSnapshot)) {
      reservedDiscountId = discountSnapshot?.id || null
    }
    const orderDiscountAmountCents = discountSnapshot?.discountAmount || 0
    const shippingDiscountAmountCents = discountSnapshot?.shippingDiscountAmount || 0
    const shippingChargeAmountCents = Math.max(0, baseShippingAmountCents - shippingDiscountAmountCents)
    const totalAmount = Math.max(0, subtotalAmount - orderDiscountAmountCents + shippingChargeAmountCents)
    const sanitizedCustomerNote = sanitizePlainText(customerNote, 500)
    const { reservationExpiresAt, reservationExpiresAtUnix } = getReservationExpiry()

    orderId = generateId('order')
    const orderNumber = generateOrderNumber()
    const metadata = {
      note: sanitizedCustomerNote,
      customerNote: sanitizedCustomerNote,
      shippingCountry: normalizedShippingCountry,
      subtotalAmount,
      shippingAmountCents: shippingChargeAmountCents,
      reservationWindowMinutes: INVENTORY_RESERVATION_WINDOW_MINUTES,
      discountUsageReserved: Boolean(reservedDiscountId),
    }

    await c.env.DB.prepare(`
      INSERT INTO orders (
        id, order_number, status, payment_status, total_amount, items, customer_email, customer_name, shipping_address, metadata,
        reservation_expires_at, discount_code, discount_snapshot, selected_shipping_rate_id, selected_shipping_rate_snapshot
      ) VALUES (?, ?, 'pending', 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      orderId,
      orderNumber,
      totalAmount,
      JSON.stringify(validatedItems),
      sanitizedCustomerEmail,
      null,
      null,
      JSON.stringify(metadata),
      reservationExpiresAt,
      discountSnapshot?.code || null,
      stringifyJson(discountSnapshot),
      shippingRate.id,
      JSON.stringify({
        id: shippingRate.id,
        regionName: shippingRate.region_name,
        displayName: shippingRate.display_name,
        priceCents: shippingRate.price_cents,
        discountedPriceCents: shippingChargeAmountCents,
        minDays: shippingRate.min_days,
        maxDays: shippingRate.max_days,
        countryCodes: shippingRate.country_codes,
        shippingCountry: normalizedShippingCountry,
      }),
    ).run()

    const reservationResult = await reserveInventoryForOrder(
      c.env.DB,
      orderId,
      orderNumber,
      validatedItems,
      reservationExpiresAt,
    )

    if (!reservationResult.success) {
      await releaseDiscountUsage(c.env.DB, reservedDiscountId)
      reservedDiscountId = null
      await c.env.DB.prepare(`
        UPDATE orders
        SET status = 'failed',
            payment_status = 'failed',
            notes = ?,
            updated_at = datetime('now')
        WHERE id = ?
      `).bind(
        reservationResult.error || 'Unable to reserve inventory for checkout.',
        orderId,
      ).run()

      return c.json({ success: false, error: reservationResult.error || 'Unable to reserve inventory.' }, 409)
    }

    const stripe = getStripe(c.env.STRIPE_SECRET_KEY)
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = validatedItems.map((item) => {
      const variantInfo = item.size && item.color ? ` (${item.color} / ${item.size})`
        : item.size ? ` (${item.size})`
          : item.color ? ` (${item.color})`
            : ''

      return {
        price_data: {
          currency: 'usd',
          product_data: {
            name: `${item.name}${variantInfo}`,
            images: item.image ? [item.image] : [],
          },
          unit_amount: Math.round(item.price * 100),
        },
        quantity: item.quantity,
      }
    })

    const redirectTargets = resolveClientRedirectTargets(
      c.env.FRONTEND_URL,
      clientContextResult.data,
      {
        successUrl: `${c.env.FRONTEND_URL}?checkout_success=1&session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${c.env.FRONTEND_URL}?checkout_cancelled=1`,
      },
    )

    const sessionOptions: Stripe.Checkout.SessionCreateParams = {
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: lineItems,
      customer_email: sanitizedCustomerEmail || undefined,
      success_url: redirectTargets.successUrl,
      cancel_url: redirectTargets.cancelUrl,
      expires_at: reservationExpiresAtUnix,
      metadata: {
        order_id: orderId,
        order_number: orderNumber,
        shipping_rate_id: shippingRate.id,
        shipping_country: normalizedShippingCountry,
        client_channel: redirectTargets.channel,
        ...(discountSnapshot ? { discount_code: discountSnapshot.code } : {}),
      },
      custom_fields: [{
        key: 'ordernote',
        label: {
          type: 'custom',
          custom: 'Order note',
        },
        optional: true,
        type: 'text',
        text: {
          ...(sanitizedCustomerNote ? { default_value: sanitizedCustomerNote.slice(0, 255) } : {}),
          maximum_length: 255,
        },
      }],
      custom_text: {
        shipping_address: {
          message: 'Enter the full delivery address for this order.',
        },
        submit: {
          message: 'Your shipping details and order note will be attached to this order.',
        },
      },
      phone_number_collection: {
        enabled: true,
      },
      payment_intent_data: {
        ...(sanitizedCustomerNote ? {
          metadata: {
            customer_note: sanitizedCustomerNote,
          },
        } : {}),
      },
      shipping_address_collection: {
        allowed_countries: [normalizedShippingCountry] as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[],
      },
      shipping_options: [{
        shipping_rate_data: {
          type: 'fixed_amount',
          fixed_amount: { amount: shippingChargeAmountCents, currency: 'usd' },
          display_name: shippingRate.display_name,
          ...(shippingRate.min_days && shippingRate.max_days ? {
            delivery_estimate: {
              minimum: { unit: 'business_day', value: shippingRate.min_days },
              maximum: { unit: 'business_day', value: shippingRate.max_days },
            },
          } : {}),
        },
      }],
    }

    if (isStripeTaxEnabled(c.env.STRIPE_TAX_ENABLED)) {
      sessionOptions.automatic_tax = { enabled: true }
    }

    if (discountSnapshot && discountSnapshot.appliesTo === 'order') {
      const coupon = await stripe.coupons.create({
        ...(discountSnapshot.type === 'percentage'
          ? { percent_off: discountSnapshot.amount }
          : { amount_off: discountSnapshot.discountAmount, currency: 'usd' }),
        duration: 'once',
        name: discountSnapshot.code,
      })
      sessionOptions.discounts = [{ coupon: coupon.id }]
    }

    applyClientContextToCheckoutSession(sessionOptions, redirectTargets)

    const session = await stripe.checkout.sessions.create(sessionOptions)
    await c.env.DB.prepare(`
      UPDATE orders
      SET stripe_session_id = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).bind(session.id, orderId).run()

    return c.json({
      success: true,
      data: {
        sessionId: session.id,
        url: session.url,
        reservationExpiresAt,
      },
    })
  } catch (error: any) {
    console.error('Create checkout session error:', error)

    try {
      await releaseDiscountUsage(c.env.DB, reservedDiscountId)
      reservedDiscountId = null
    } catch (discountCleanupError) {
      console.error('Failed to release discount usage after checkout error:', discountCleanupError)
    }

    if (orderId) {
      try {
        await releaseInventoryReservations(c.env.DB, orderId, 'checkout_reservation_released')
        await c.env.DB.prepare(`
          UPDATE orders
          SET status = 'failed',
              payment_status = 'failed',
              notes = ?,
              updated_at = datetime('now')
          WHERE id = ?
        `).bind(
          sanitizePlainText(error?.message, 1000) || 'Failed to create checkout session',
          orderId,
        ).run()
      } catch (cleanupError) {
        console.error('Failed to clean up checkout session creation error:', cleanupError)
      }
    }

    const status = typeof error?.message === 'string' && error.message.toLowerCase().includes('redirect')
      ? 400
      : 500
    return c.json({ success: false, error: error.message || 'Failed to create checkout session' }, status)
  }
})

// POST /checkout/webhook - Handle Stripe webhooks
checkoutRoutes.post('/webhook', async (c) => {
  const signature = c.req.header('stripe-signature')
  if (!signature) {
    return c.json({ error: 'Missing signature' }, 400)
  }

  const body = await c.req.text()
  const stripe = getStripe(c.env.STRIPE_SECRET_KEY)

  let event: Stripe.Event
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, c.env.STRIPE_WEBHOOK_SECRET)
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message)
    return c.json({ error: 'Invalid signature' }, 400)
  }

  try {
    const webhookState = await beginWebhookProcessing(c.env.DB, {
      id: event.id,
      type: event.type,
      payload: event.data?.object || null,
    })

    if (!webhookState.shouldProcess) {
      return c.json({ received: true, duplicate: true })
    }

    switch (event.type) {
      case 'checkout.session.completed':
        await handleCompletedCheckoutSession(c, stripe, event.data.object as Stripe.Checkout.Session, event.id)
        break
      case 'checkout.session.expired':
        await handleExpiredCheckoutSession(c, event.data.object as Stripe.Checkout.Session, event.id)
        break
      case 'payment_intent.payment_failed':
        await handlePaymentIntentFailure(c, event.data.object as Stripe.PaymentIntent, event.id)
        break
      case 'charge.refunded':
        await handleChargeRefunded(c, event.data.object as Stripe.Charge, event.id)
        break
      case 'refund.updated':
        await handleRefundUpdated(c, stripe, event.data.object as Stripe.Refund, event.id)
        break
      case 'charge.dispute.created':
        await handleChargeDisputeCreated(c, event.data.object as Stripe.Dispute, event.id)
        break
      case 'charge.dispute.closed':
        await handleChargeDisputeClosed(c, event.data.object as Stripe.Dispute, event.id)
        break
      default:
        break
    }

    await completeWebhookProcessing(c.env.DB, event.id)
    return c.json({ received: true })
  } catch (error: any) {
    console.error('Webhook error:', error)
    await failWebhookProcessing(c.env.DB, event.id, error)
    return c.json({ error: 'Webhook handler failed' }, 500)
  }
})

// GET /checkout/order/:id - Get order details for success page
checkoutRoutes.get('/order/:id', async (c) => {
  try {
    const sessionId = c.req.param('id')
    let order = await c.env.DB.prepare('SELECT * FROM orders WHERE stripe_session_id = ?').bind(sessionId).first() as any

    if (!order) {
      return c.json({ success: false, error: 'Order not found' }, 404)
    }

    let finalAmount = Number(order.total_amount || 0) / 100
    try {
      const stripe = getStripe(c.env.STRIPE_SECRET_KEY)
      const session = await stripe.checkout.sessions.retrieve(sessionId)
      const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : order.stripe_payment_intent
      const paymentIntent = await retrievePaymentIntentDetails(stripe, paymentIntentId)
      if (session.amount_total) {
        finalAmount = session.amount_total / 100
      }

      if (!order.shipping_address || !getCustomerOrderNote(order.metadata)) {
        const shippingDetails = getSessionShippingDetails(session, paymentIntent)
        const customerNote = sanitizePlainText(
          getSessionCustomFieldValue(session, 'ordernote')
            || paymentIntent?.metadata?.customer_note
            || getCustomerOrderNote(order.metadata),
          500,
        )
        const shippingCountry = normalizeCountryCode(
          shippingDetails?.address?.country
            || (parseOrderMetadata(order.metadata)?.shippingCountry as string | undefined)
            || 'US',
        )
        const mergedMetadata = {
          ...(parseOrderMetadata(order.metadata) || {}),
          shippingCountry,
          ...(customerNote ? { note: customerNote, customerNote } : {}),
        }

        if (shippingDetails || customerNote || session.customer_details?.name || session.customer_details?.email) {
          await c.env.DB.prepare(`
            UPDATE orders
            SET stripe_payment_intent = COALESCE(?, stripe_payment_intent),
                customer_email = COALESCE(?, customer_email),
                customer_name = COALESCE(?, customer_name),
                shipping_address = COALESCE(?, shipping_address),
                metadata = COALESCE(?, metadata),
                updated_at = datetime('now')
            WHERE id = ?
          `).bind(
            paymentIntentId || null,
            session.customer_details?.email || null,
            session.customer_details?.name || shippingDetails?.name || null,
            shippingDetails ? JSON.stringify(shippingDetails) : null,
            stringifyJson(mergedMetadata),
            order.id,
          ).run()

          order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(order.id).first() as any
        }
      }
    } catch (stripeErr) {
      console.error('Failed to fetch Stripe session:', stripeErr)
    }

    const email = order.customer_email || ''
    const maskedEmail = email ? `${email.substring(0, 3)}***@${email.split('@')[1]}` : null

    return c.json({
      success: true,
      data: {
        id: order.id,
        orderNumber: order.order_number,
        status: order.status,
        paymentStatus: order.payment_status || 'pending',
        totalAmount: finalAmount,
        refundedAmount: Number(order.refunded_amount_cents || 0) / 100,
        items: parseOrderItems(order.items),
        shippingAddress: parseStoredShippingAddress(order.shipping_address),
        customerNote: getCustomerOrderNote(order.metadata),
        maskedEmail,
        createdAt: order.created_at,
      },
    })
  } catch (error) {
    console.error('Get order error:', error)
    return c.json({ success: false, error: 'Failed to get order' }, 500)
  }
})

async function reconcilePaidOrders(env: AppEnv['Bindings']) {
  const { results } = await env.DB.prepare(`
    SELECT *
    FROM orders
    WHERE payment_status = 'paid'
      AND inventory_deducted_at IS NULL
    ORDER BY created_at ASC
    LIMIT 25
  `).all() as { results: OrderRecord[] }

  let fixed = 0
  for (const order of results || []) {
    const converted = await convertInventoryReservations(env.DB, order.id)
    if (converted > 0) {
      await env.DB.prepare(`
        UPDATE orders
        SET inventory_deducted_at = datetime('now'),
            updated_at = datetime('now')
        WHERE id = ?
      `).bind(order.id).run()
      fixed += 1
      continue
    }

    const oversoldItems = await fallbackDeductInventoryForOrder(env.DB, order)
    await env.DB.prepare(`
      UPDATE orders
      SET inventory_deducted_at = datetime('now'),
          notes = CASE
            WHEN ? IS NULL THEN notes
            WHEN notes IS NULL OR notes = '' THEN ?
            ELSE notes || ' | ' || ?
          END,
          updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      oversoldItems.length > 0 ? `OVERSOLD ALERT: ${oversoldItems.join(', ')}` : null,
      oversoldItems.length > 0 ? `OVERSOLD ALERT: ${oversoldItems.join(', ')}` : null,
      oversoldItems.length > 0 ? `OVERSOLD ALERT: ${oversoldItems.join(', ')}` : null,
      order.id,
    ).run()
    fixed += 1
  }

  return fixed
}

async function reconcileRefundedOrders(env: AppEnv['Bindings']) {
  const { results } = await env.DB.prepare(`
    SELECT *
    FROM orders
    WHERE EXISTS (
      SELECT 1
      FROM order_refunds r
      WHERE r.order_id = orders.id
        AND r.status = 'succeeded'
    )
      AND payment_status NOT IN ('refunded', 'partially_refunded')
    LIMIT 25
  `).all() as { results: OrderRecord[] }

  let fixed = 0
  for (const order of results || []) {
    const refundSummary = await syncOrderRefundTotals(env.DB, order.id)
    if (refundSummary.totalRefundedCents > 0) {
      await applyRefundState(env.DB, order, 'reconciliation', refundSummary.totalRefundedCents)
      fixed += 1
    }
  }

  return fixed
}

async function reconcileFulfillmentHolds(env: AppEnv['Bindings']) {
  const { results } = await env.DB.prepare(`
    SELECT id, shipping_address, selected_shipping_rate_snapshot
    FROM orders
    WHERE fulfillment_hold_reason IS NOT NULL
    LIMIT 25
  `).all() as {
    results: Array<{
      id: string
      shipping_address: string | null
      selected_shipping_rate_snapshot: string | null
    }>
  }

  let fixed = 0
  for (const order of results || []) {
    if (!order.shipping_address || !order.selected_shipping_rate_snapshot) {
      continue
    }

    try {
      const shippingAddress = JSON.parse(order.shipping_address)
      const shippingSnapshot = JSON.parse(order.selected_shipping_rate_snapshot)
      const shippingCountry = normalizeCountryCode(shippingAddress?.address?.country || shippingAddress?.country || '')

      if (shippingCountry && shippingRateMatchesCountry(shippingSnapshot.countryCodes, shippingCountry)) {
        await env.DB.prepare(`
          UPDATE orders
          SET fulfillment_hold_reason = NULL,
              updated_at = datetime('now')
          WHERE id = ?
        `).bind(order.id).run()
        fixed += 1
      }
    } catch (error) {
      console.error('Failed to reconcile fulfillment hold:', error)
    }
  }

  return fixed
}

export async function cleanupStalePendingOrders(env: AppEnv['Bindings']) {
  try {
    const staleReservations = await env.DB.prepare(`
      SELECT DISTINCT order_id
      FROM inventory_reservations
      WHERE status = 'active'
        AND datetime(expires_at) < datetime('now')
      LIMIT 100
    `).all() as { results: Array<{ order_id: string }> }

    let cancelled = 0
    for (const row of staleReservations.results || []) {
      const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(row.order_id).first() as OrderRecord | null
      await releaseInventoryReservations(env.DB, row.order_id, 'checkout_reservation_expired', 'expired')
      if (order && order.payment_status !== 'paid') {
        await releaseDiscountUsage(env.DB, getReservedDiscountId(order))
      }
      await env.DB.prepare(`
        UPDATE orders
        SET status = CASE WHEN payment_status = 'paid' THEN status ELSE 'cancelled' END,
            payment_status = CASE WHEN payment_status = 'paid' THEN payment_status ELSE 'cancelled' END,
            notes = CASE
              WHEN notes IS NULL OR notes = '' THEN 'Checkout reservation expired before payment completion.'
              ELSE notes || ' | Checkout reservation expired before payment completion.'
            END,
            updated_at = datetime('now')
        WHERE id = ?
      `).bind(row.order_id).run()
      cancelled += 1
    }

    const staleOrders = await env.DB.prepare(`
      SELECT id
      FROM orders
      WHERE status = 'pending'
        AND payment_status = 'pending'
        AND datetime(created_at) < datetime('now', '-7 days')
      LIMIT 100
    `).all() as { results: Array<{ id: string }> }

    for (const order of staleOrders.results || []) {
      await env.DB.prepare(`
        UPDATE orders
        SET status = 'cancelled',
            payment_status = 'cancelled',
            notes = CASE
              WHEN notes IS NULL OR notes = '' THEN 'Cancelled automatically after 7 days without payment completion.'
              ELSE notes || ' | Cancelled automatically after 7 days without payment completion.'
            END,
            updated_at = datetime('now')
        WHERE id = ?
      `).bind(order.id).run()
    }

    const paidOrdersFixed = await reconcilePaidOrders(env)
    const refundedOrdersFixed = await reconcileRefundedOrders(env)
    const fulfillmentHoldsFixed = await reconcileFulfillmentHolds(env)

    return {
      cleaned: cancelled + (staleOrders.results?.length || 0),
      reconciled: {
        paidOrdersFixed,
        refundedOrdersFixed,
        fulfillmentHoldsFixed,
      },
    }
  } catch (error) {
    console.error('Failed to clean up stale pending orders:', error)
    return { cleaned: 0, error: String(error) }
  }
}

export default checkoutRoutes
