import { Hono } from 'hono'
import { Resend } from 'resend'
import Stripe from 'stripe'
import { authenticate, requireManager } from '../middleware/auth'
import type { AppEnv } from '../types/app'
import { getRequestMeta, logAudit } from '../utils/audit'
import { getAdminOrderSourceSummary, REVENUE_ELIGIBLE_SQL } from '../utils/adminMetrics'
import { generateId } from '../utils/auth'
import {
  getCustomerOrderNote,
  isValidOrderStatus,
  normalizeTrackingUrl,
  normalizeTrackingLookup,
  ORDER_STATUSES,
  parseOrderMetadata,
  parseOrderItems,
  parseStoredShippingAddress,
  resolveTrackingUrl,
  sanitizeCustomerName,
  sanitizePublicShippingAddress,
} from '../utils/orders'
import { renderBrandedEmail, renderEmailButton, renderInfoPanel } from '../utils/emailTemplates'
import { escapeHtml } from '../utils/text'
import {
  normalizeReceiptRecipients,
  sendOrderReceiptEmails,
  type ReceiptEmailOrder,
} from '../utils/orderEmails'

const MAX_TRACKING_NUMBER_LENGTH = 120
const MAX_TRACKING_CARRIER_LENGTH = 40
const MAX_ORDER_NOTES_LENGTH = 1000
const MAX_REFUND_REASON_LENGTH = 250
const MAX_RECEIPT_TEST_RECIPIENTS = 5

export const orderRoutes = new Hono<AppEnv>()

function getStripe(secretKey: string) {
  return new Stripe(secretKey, {
    apiVersion: '2024-09-30.acacia' as any,
  })
}

function safeParseJson(value: string | null | undefined) {
  if (!value) {
    return null
  }

  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function buildOrderSummary(order: any) {
  return {
    id: order.id,
    orderNumber: order.order_number,
    status: order.status,
    paymentStatus: order.payment_status || 'pending',
    refundedAmount: Number(order.refunded_amount_cents || 0) / 100,
    total: Number(order.total_amount || 0) / 100,
    items: parseOrderItems(order.items),
    customerEmail: order.customer_email,
    customerName: order.customer_name,
    shippingAddress: parseStoredShippingAddress(order.shipping_address),
    customerNote: getCustomerOrderNote(order.metadata),
    trackingNumber: order.tracking_number,
    trackingCarrier: order.tracking_carrier,
    trackingUrl: resolveTrackingUrl(order.tracking_number, order.tracking_carrier, order.metadata),
    notes: order.notes,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    shippedAt: order.shipped_at,
    deliveredAt: order.delivered_at,
  }
}

function buildAdminOrderDetail(order: any) {
  return {
    ...buildOrderSummary(order),
    stripeSessionId: order.stripe_session_id,
    stripePaymentIntent: order.stripe_payment_intent,
    stripeChargeId: order.stripe_charge_id,
    reservationExpiresAt: order.reservation_expires_at,
    reservationReleasedAt: order.reservation_released_at,
    fulfillmentHoldReason: order.fulfillment_hold_reason,
    taxSnapshot: safeParseJson(order.tax_snapshot),
    lastWebhookEventId: order.last_webhook_event_id,
  }
}

function normalizeVerificationValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizePostalCode(value: unknown) {
  return normalizeVerificationValue(value).replace(/[^a-z0-9]/gi, '').toUpperCase()
}

function postalCodesMatch(stored: string | null | undefined, supplied: string) {
  const storedCode = normalizePostalCode(stored)
  const suppliedCode = normalizePostalCode(supplied)
  if (!storedCode || !suppliedCode) {
    return false
  }
  return storedCode === suppliedCode
    || (suppliedCode.length >= 4 && storedCode.startsWith(suppliedCode))
    || (storedCode.length >= 4 && suppliedCode.startsWith(storedCode))
}

function buildPublicTrackingData(order: any) {
  const items = parseOrderItems(order.items).map((item) => ({
    name: item.name,
    quantity: Number(item.quantity || 1),
    size: item.size,
    color: item.color,
    image: item.image,
  }))

  return {
    orderNumber: order.order_number,
    status: order.status,
    items,
    customerName: sanitizeCustomerName(order.customer_name),
    shippingAddress: sanitizePublicShippingAddress(order.shipping_address),
    trackingNumber: order.tracking_number,
    trackingCarrier: order.tracking_carrier,
    trackingUrl: resolveTrackingUrl(order.tracking_number, order.tracking_carrier, order.metadata),
    createdAt: order.created_at,
    shippedAt: order.shipped_at || null,
    deliveredAt: order.delivered_at || null,
  }
}

function buildReceiptResponse(results: Awaited<ReturnType<typeof sendOrderReceiptEmails>>) {
  const sentCount = results.filter((result) => result.status === 'sent').length
  const failedCount = results.length - sentCount
  return {
    success: failedCount === 0,
    data: {
      sentCount,
      failedCount,
      results,
    },
  }
}

function buildDiagnosticReceiptOrder(): ReceiptEmailOrder {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13)
  return {
    id: `receipt-test-${stamp}`,
    order_number: `TEST-RECEIPT-${stamp}`,
    customer_email: 'diagnostic@example.com',
    customer_name: 'Receipt Diagnostic',
    total_amount: 50,
    items: JSON.stringify([{
      id: 'receipt-delivery-test',
      name: 'Receipt Delivery Diagnostic',
      price: 0.5,
      quantity: 1,
      color: 'Test',
      size: 'N/A',
    }]),
    shipping_address: JSON.stringify({
      name: 'Receipt Diagnostic',
      address: {
        line1: 'No shipment created',
        city: 'Diagnostic',
        state: 'Test',
        postal_code: '00000',
        country: 'US',
      },
    }),
  }
}

async function findTrackableOrder(db: D1Database, lookup: string) {
  return db.prepare(
    `SELECT order_number, status, items, customer_email, customer_name, shipping_address, tracking_number, tracking_carrier,
            metadata, created_at, shipped_at, delivered_at
     FROM orders
     WHERE (UPPER(order_number) = ? OR UPPER(tracking_number) = ?)
       AND status != 'pending'
     ORDER BY updated_at DESC
     LIMIT 1`
  ).bind(lookup, lookup).first() as Promise<any>
}

function hasTrackingVerification(order: any, email?: unknown, postalCode?: unknown) {
  const suppliedEmail = normalizeVerificationValue(email).toLowerCase()
  if (suppliedEmail && suppliedEmail === String(order.customer_email || '').trim().toLowerCase()) {
    return true
  }

  const shippingAddress = parseStoredShippingAddress(order.shipping_address)
  return postalCodesMatch(shippingAddress?.postal_code, normalizeVerificationValue(postalCode))
}

// GET /orders - Get current user's order history
orderRoutes.get('/', authenticate, async (c) => {
  try {
    const user = c.get('user')

    const { results } = await c.env.DB.prepare(
      `SELECT id, order_number, status, payment_status, refunded_amount_cents, total_amount, items, customer_email, customer_name,
              shipping_address, tracking_number, tracking_carrier, notes, metadata, created_at, updated_at, shipped_at, delivered_at
       FROM orders
       WHERE customer_email = ? AND status != 'pending'
       ORDER BY created_at DESC
       LIMIT 50`
    ).bind(user.email).all()

    return c.json({ success: true, data: (results || []).map(buildOrderSummary) })
  } catch (error) {
    console.error('Get user orders error:', error)
    return c.json({ success: false, error: 'Failed to fetch orders' }, 500)
  }
})

// GET /orders/admin/all - Get all orders (admin only)
orderRoutes.get('/admin/all', ...requireManager, async (c) => {
  try {
    const status = c.req.query('status')
    const page = Math.max(1, parseInt(c.req.query('page') || '1', 10))
    const limit = Math.min(Math.max(parseInt(c.req.query('limit') || '50', 10), 1), 100)
    const offset = (page - 1) * limit

    let query = `SELECT id, order_number, status, payment_status, refunded_amount_cents, total_amount, items, customer_email, customer_name,
                        shipping_address, stripe_session_id, stripe_payment_intent, stripe_charge_id, tracking_number, tracking_carrier, notes, metadata,
                        reservation_expires_at, reservation_released_at, fulfillment_hold_reason, last_webhook_event_id,
                        created_at, updated_at, shipped_at, delivered_at
                 FROM orders`
    let countQuery = 'SELECT COUNT(*) as total FROM orders'
    const params: any[] = []
    const countParams: any[] = []

    if (status && status !== 'all') {
      if (status === 'paid') {
        query += ` WHERE ${REVENUE_ELIGIBLE_SQL}`
        countQuery += ` WHERE ${REVENUE_ELIGIBLE_SQL}`
      } else {
        query += ' WHERE status = ?'
        countQuery += ' WHERE status = ?'
        params.push(status)
        countParams.push(status)
      }
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?'
    params.push(limit, offset)

    const { results } = await c.env.DB.prepare(query).bind(...params).all()
    const totalResult = countParams.length
      ? await c.env.DB.prepare(countQuery).bind(...countParams).first() as any
      : await c.env.DB.prepare(countQuery).first() as any

    const orders = (results || []).map((order: any) => {
      const items = parseOrderItems(order.items)
      return {
        id: order.id,
        orderNumber: order.order_number,
        status: order.status,
        paymentStatus: order.payment_status || 'pending',
        refundedAmount: Number(order.refunded_amount_cents || 0) / 100,
        total: Number(order.total_amount || 0) / 100,
        itemCount: items.length,
        itemSummary: items.slice(0, 2).map((item) => item.name).join(', ') + (items.length > 2 ? '...' : ''),
        customerEmail: order.customer_email,
        customerName: order.customer_name,
        customerNote: getCustomerOrderNote(order.metadata),
        trackingNumber: order.tracking_number,
        trackingCarrier: order.tracking_carrier,
        notes: order.notes,
        stripeSessionId: order.stripe_session_id,
        stripePaymentIntent: order.stripe_payment_intent,
        stripeChargeId: order.stripe_charge_id,
        reservationExpiresAt: order.reservation_expires_at,
        reservationReleasedAt: order.reservation_released_at,
        fulfillmentHoldReason: order.fulfillment_hold_reason,
        lastWebhookEventId: order.last_webhook_event_id,
        createdAt: order.created_at,
        updatedAt: order.updated_at,
        shippedAt: order.shipped_at,
        deliveredAt: order.delivered_at,
      }
    })

    const countResults = await c.env.DB.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN ${REVENUE_ELIGIBLE_SQL} THEN 1 ELSE 0 END) as paid,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
        SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) as processing,
        SUM(CASE WHEN status = 'shipped' THEN 1 ELSE 0 END) as shipped,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
        SUM(CASE WHEN payment_status = 'refunded' THEN 1 ELSE 0 END) as refunded,
        SUM(CASE WHEN payment_status = 'partially_refunded' THEN 1 ELSE 0 END) as partiallyRefunded,
        SUM(CASE WHEN payment_status = 'disputed' THEN 1 ELSE 0 END) as disputed
      FROM orders
    `).first() as any
    const orderSource = await getAdminOrderSourceSummary(c.env.DB)

    return c.json({
      success: true,
      data: orders,
      pagination: {
        page,
        limit,
        total: Number(totalResult?.total || 0),
        totalPages: Math.ceil(Number(totalResult?.total || 0) / limit),
      },
      counts: {
        total: Number(countResults?.total || 0),
        paid: Number(countResults?.paid || 0),
        pending: Number(countResults?.pending || 0),
        failed: Number(countResults?.failed || 0),
        processing: Number(countResults?.processing || 0),
        shipped: Number(countResults?.shipped || 0),
        delivered: Number(countResults?.delivered || 0),
        cancelled: Number(countResults?.cancelled || 0),
        refunded: Number(countResults?.refunded || 0),
        partiallyRefunded: Number(countResults?.partiallyRefunded || 0),
        disputed: Number(countResults?.disputed || 0),
      },
      meta: {
        environment: c.env.ENVIRONMENT || null,
        frontendUrl: c.env.FRONTEND_URL || null,
        apiUrl: c.env.API_URL || null,
        orderSource,
      },
    })
  } catch (error) {
    console.error('Get admin orders error:', error)
    return c.json({ success: false, error: 'Failed to fetch orders' }, 500)
  }
})

// GET /orders/admin/:id - Get full order details (admin only)
orderRoutes.get('/admin/:id', ...requireManager, async (c) => {
  try {
    const orderId = c.req.param('id')

    const order = await c.env.DB.prepare(
      `SELECT id, order_number, status, payment_status, refunded_amount_cents, total_amount, items, customer_email, customer_name,
              shipping_address, stripe_session_id, stripe_payment_intent, stripe_charge_id, tracking_number, tracking_carrier, notes, metadata,
              reservation_expires_at, reservation_released_at, fulfillment_hold_reason, tax_snapshot, last_webhook_event_id,
              created_at, updated_at, shipped_at, delivered_at
       FROM orders
       WHERE id = ?`
    ).bind(orderId).first() as any

    if (!order) {
      return c.json({ success: false, error: 'Order not found' }, 404)
    }

    const refunds = await c.env.DB.prepare(`
      SELECT stripe_refund_id, stripe_charge_id, amount_cents, currency, status, reason, metadata, created_at, updated_at
      FROM order_refunds
      WHERE order_id = ?
      ORDER BY created_at DESC
    `).bind(orderId).all() as { results: any[] }

    const disputes = await c.env.DB.prepare(`
      SELECT stripe_dispute_id, stripe_charge_id, amount_cents, currency, status, reason, evidence_due_by, metadata, created_at, updated_at
      FROM order_disputes
      WHERE order_id = ?
      ORDER BY created_at DESC
    `).bind(orderId).all() as { results: any[] }

    return c.json({
      success: true,
      data: {
        ...buildAdminOrderDetail(order),
        refunds: (refunds.results || []).map((refund) => ({
          refundId: refund.stripe_refund_id,
          chargeId: refund.stripe_charge_id,
          amount: Number(refund.amount_cents || 0) / 100,
          currency: refund.currency,
          status: refund.status,
          reason: refund.reason,
          metadata: safeParseJson(refund.metadata),
          createdAt: refund.created_at,
          updatedAt: refund.updated_at,
        })),
        disputes: (disputes.results || []).map((dispute) => ({
          disputeId: dispute.stripe_dispute_id,
          chargeId: dispute.stripe_charge_id,
          amount: Number(dispute.amount_cents || 0) / 100,
          currency: dispute.currency,
          status: dispute.status,
          reason: dispute.reason,
          evidenceDueBy: dispute.evidence_due_by,
          metadata: safeParseJson(dispute.metadata),
          createdAt: dispute.created_at,
          updatedAt: dispute.updated_at,
        })),
      },
    })
  } catch (error) {
    console.error('Get admin order error:', error)
    return c.json({ success: false, error: 'Failed to fetch order details' }, 500)
  }
})

// GET /orders/:id - Get specific order details for current customer
orderRoutes.get('/:id', authenticate, async (c) => {
  try {
    const user = c.get('user')
    const orderId = c.req.param('id')

    const order = await c.env.DB.prepare(
      `SELECT id, order_number, status, payment_status, refunded_amount_cents, total_amount, items, customer_email, customer_name,
              shipping_address, tracking_number, tracking_carrier, notes, metadata, created_at, updated_at, shipped_at, delivered_at
       FROM orders
       WHERE id = ? AND customer_email = ?`
    ).bind(orderId, user.email).first() as any

    if (!order) {
      return c.json({ success: false, error: 'Order not found' }, 404)
    }

    return c.json({ success: true, data: buildOrderSummary(order) })
  } catch (error) {
    console.error('Get order error:', error)
    return c.json({ success: false, error: 'Failed to fetch order' }, 500)
  }
})

// POST /orders/admin/test-receipt - Send diagnostic receipt emails without creating an order
orderRoutes.post('/admin/test-receipt', ...requireManager, async (c) => {
  try {
    const user = c.get('user')
    const body = await c.req.json().catch(() => ({})) as {
      recipients?: string[]
      recipientEmail?: string
    }
    const requestedRecipients = body.recipients || body.recipientEmail
    const { recipients, invalidRecipients } = normalizeReceiptRecipients(requestedRecipients)

    if (invalidRecipients.length > 0) {
      return c.json({ success: false, error: `Invalid recipient email: ${invalidRecipients[0]}` }, 400)
    }
    if (recipients.length === 0) {
      return c.json({ success: false, error: 'At least one recipient email is required.' }, 400)
    }
    if (recipients.length > MAX_RECEIPT_TEST_RECIPIENTS) {
      return c.json({ success: false, error: `Test receipt sends are limited to ${MAX_RECEIPT_TEST_RECIPIENTS} recipients.` }, 400)
    }

    const testOrder = buildDiagnosticReceiptOrder()
    const results = await sendOrderReceiptEmails(c.env, testOrder, {
      recipients,
      emailType: 'test_receipt',
      subjectPrefix: '[TEST] ',
      metadata: {
        source: 'admin.test_receipt',
        initiatedBy: user.email,
        diagnostic: true,
      },
    })

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'order.receipt_test_send',
      targetType: 'order_email_attempt',
      targetId: testOrder.id,
      details: { recipients, sentCount: results.filter((result) => result.status === 'sent').length },
      ...getRequestMeta(c),
    })

    return c.json(buildReceiptResponse(results))
  } catch (error) {
    console.error('Send test receipt error:', error)
    return c.json({ success: false, error: 'Failed to send test receipt' }, 500)
  }
})

// POST /orders/admin/:id/resend-receipt - Resend a real order receipt
orderRoutes.post('/admin/:id/resend-receipt', ...requireManager, async (c) => {
  try {
    const user = c.get('user')
    const orderId = c.req.param('id')
    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first() as any
    if (!order) {
      return c.json({ success: false, error: 'Order not found' }, 404)
    }
    if (order.payment_status !== 'paid' && !['paid', 'processing', 'shipped', 'delivered'].includes(order.status)) {
      return c.json({ success: false, error: 'Only paid orders can have receipts resent.' }, 400)
    }

    const body = await c.req.json().catch(() => ({})) as {
      recipients?: string[]
      recipientEmail?: string
    }
    const requestedRecipients = body.recipients || body.recipientEmail
    const { recipients, invalidRecipients } = normalizeReceiptRecipients(requestedRecipients, order.customer_email)

    if (invalidRecipients.length > 0) {
      return c.json({ success: false, error: `Invalid recipient email: ${invalidRecipients[0]}` }, 400)
    }
    if (recipients.length === 0) {
      return c.json({ success: false, error: 'This order does not have a receipt recipient email.' }, 400)
    }
    if (recipients.length > MAX_RECEIPT_TEST_RECIPIENTS) {
      return c.json({ success: false, error: `Receipt resends are limited to ${MAX_RECEIPT_TEST_RECIPIENTS} recipients.` }, 400)
    }

    const results = await sendOrderReceiptEmails(c.env, order, {
      recipients,
      emailType: 'order_receipt',
      metadata: {
        source: 'admin.resend_receipt',
        initiatedBy: user.email,
      },
    })

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'order.receipt_resend',
      targetType: 'order',
      targetId: order.id,
      details: { recipients, sentCount: results.filter((result) => result.status === 'sent').length },
      ...getRequestMeta(c),
    })

    return c.json(buildReceiptResponse(results))
  } catch (error) {
    console.error('Resend receipt error:', error)
    return c.json({ success: false, error: 'Failed to resend receipt' }, 500)
  }
})

// PUT /orders/admin/:id - Update order (admin only)
orderRoutes.put('/admin/:id', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const orderId = c.req.param('id')
    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first() as any
    if (!order) {
      return c.json({ success: false, error: 'Order not found' }, 404)
    }

    const body = await c.req.json()
    const nextStatus = typeof body.status === 'string' ? body.status.trim().toLowerCase() : undefined
    const trackingNumber = typeof body.trackingNumber === 'string' ? body.trackingNumber.trim() : body.trackingNumber
    const trackingCarrier = typeof body.trackingCarrier === 'string' ? body.trackingCarrier.trim() : body.trackingCarrier
    const trackingUrl = body.trackingUrl !== undefined ? normalizeTrackingUrl(body.trackingUrl) : undefined
    const notes = typeof body.notes === 'string' ? body.notes.trim() : body.notes

    if (nextStatus !== undefined && !isValidOrderStatus(nextStatus)) {
      return c.json({ success: false, error: `Status must be one of: ${ORDER_STATUSES.join(', ')}` }, 400)
    }
    if (trackingNumber && trackingNumber.length > MAX_TRACKING_NUMBER_LENGTH) {
      return c.json({ success: false, error: 'Tracking number is too long' }, 400)
    }
    if (trackingCarrier && trackingCarrier.length > MAX_TRACKING_CARRIER_LENGTH) {
      return c.json({ success: false, error: 'Tracking carrier is too long' }, 400)
    }
    if (notes && notes.length > MAX_ORDER_NOTES_LENGTH) {
      return c.json({ success: false, error: 'Notes are too long' }, 400)
    }

    const updates: string[] = []
    const params: any[] = []

    if (nextStatus && nextStatus !== order.status) {
      updates.push('status = ?')
      params.push(nextStatus)
      if (nextStatus === 'shipped') {
        updates.push("shipped_at = COALESCE(shipped_at, datetime('now'))")
      }
      if (nextStatus === 'delivered') {
        updates.push("delivered_at = COALESCE(delivered_at, datetime('now'))")
      }
    }

    if (trackingNumber !== undefined && trackingNumber !== order.tracking_number) {
      updates.push('tracking_number = ?')
      params.push(trackingNumber || null)
    }

    if (trackingCarrier !== undefined && trackingCarrier !== order.tracking_carrier) {
      updates.push('tracking_carrier = ?')
      params.push(trackingCarrier || null)
    }

    if (notes !== undefined && notes !== order.notes) {
      updates.push('notes = ?')
      params.push(notes || null)
    }

    if (body.trackingUrl !== undefined) {
      const metadata = parseOrderMetadata(order.metadata) || {}
      const previousTrackingUrl = normalizeTrackingUrl(metadata.trackingUrl)
      if (trackingUrl !== previousTrackingUrl) {
        if (trackingUrl) {
          metadata.trackingUrl = trackingUrl
        } else {
          delete metadata.trackingUrl
        }
        updates.push('metadata = ?')
        params.push(JSON.stringify(metadata))
      }
    }

    if (updates.length === 0) {
      return c.json({ success: false, error: 'No fields to update' }, 400)
    }

    updates.push("updated_at = datetime('now')")
    params.push(orderId)

    await c.env.DB.prepare(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run()

    const updatedOrder = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first() as any
    const requestMeta = getRequestMeta(c)

    if (nextStatus && nextStatus !== order.status) {
      await logAudit(c.env.DB, {
        adminId: user.userId,
        adminEmail: user.email,
        action: 'order.status_update',
        targetType: 'order',
        targetId: orderId,
        details: { from: order.status, to: nextStatus },
        ...requestMeta,
      })
    }

    if ((trackingNumber !== undefined && trackingNumber !== order.tracking_number) || (trackingCarrier !== undefined && trackingCarrier !== order.tracking_carrier) || body.trackingUrl !== undefined) {
      await logAudit(c.env.DB, {
        adminId: user.userId,
        adminEmail: user.email,
        action: 'order.tracking_update',
        targetType: 'order',
        targetId: orderId,
        details: {
          trackingNumber: trackingNumber || null,
          trackingCarrier: trackingCarrier || null,
          trackingUrl: trackingUrl || null,
        },
        ...requestMeta,
      })
    }

    if (trackingNumber && updatedOrder.customer_email) {
      try {
        const resend = new Resend(c.env.RESEND_API_KEY)
        const items = parseOrderItems(updatedOrder.items)
        const resolvedTrackingUrl = resolveTrackingUrl(trackingNumber, trackingCarrier || updatedOrder.tracking_carrier, updatedOrder.metadata)
        const itemsHtml = items.slice(0, 3).map((item) => `
          <tr>
            <td style="padding:12px 0;border-bottom:1px solid #2a2a30;">
              ${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name || 'Item')}" style="width:56px;height:56px;object-fit:cover;border:1px solid #2a2a30;">` : '<div style="width:56px;height:56px;background:#202026;border:1px solid #2a2a30;"></div>'}
            </td>
            <td style="padding:12px 0 12px 14px;border-bottom:1px solid #2a2a30;color:#ffffff;">
              <div style="font-weight:800;font-size:14px;">${escapeHtml(item.name || 'Item')}</div>
              <div style="margin-top:4px;color:#a1a1aa;font-size:13px;">${escapeHtml(item.color || '')}${item.color && item.size ? ' / ' : ''}${escapeHtml(item.size || '')} x ${Number(item.quantity || 1)}</div>
            </td>
          </tr>
        `).join('')
        const trackingPanel = renderInfoPanel('Tracking Information', `
          <p style="margin:0 0 8px 0;color:#ffffff;font-size:16px;line-height:1.5;"><strong>Carrier:</strong> ${escapeHtml(trackingCarrier || updatedOrder.tracking_carrier || 'Shipping Partner')}</p>
          <p style="margin:0;color:#ffffff;font-size:16px;line-height:1.5;"><strong>Tracking:</strong> ${escapeHtml(trackingNumber)}</p>
          ${resolvedTrackingUrl ? renderEmailButton({ label: 'Track Package', url: resolvedTrackingUrl }) : ''}
        `)

        await resend.emails.send({
          from: 'RESILIENT <noreply@example.com>',
          replyTo: 'noreply@example.com',
          to: updatedOrder.customer_email,
          subject: `Your order has shipped! Order #${updatedOrder.order_number}`,
          html: renderBrandedEmail({
            title: 'Your Order Is On The Way',
            eyebrow: 'Shipping Update',
            preheader: `Order ${updatedOrder.order_number} has tracking information.`,
            bodyHtml: `
              ${trackingPanel}
              ${renderInfoPanel('Items Shipped', `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;">${itemsHtml}</table>`)}
            `,
            button: resolvedTrackingUrl ? { label: 'Track Package', url: resolvedTrackingUrl } : undefined,
          }),
        })
      } catch (emailError) {
        console.error('Failed to send shipping notification:', emailError)
      }
    }

    return c.json({ success: true, data: buildOrderSummary(updatedOrder) })
  } catch (error) {
    console.error('Update order error:', error)
    return c.json({ success: false, error: 'Failed to update order' }, 500)
  }
})

// POST /orders/admin/:id/refund - Issue a Stripe refund and persist local metadata
orderRoutes.post('/admin/:id/refund', ...requireManager, async (c) => {
  try {
    const user = c.get('user')
    const orderId = c.req.param('id')
    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first() as any
    if (!order) {
      return c.json({ success: false, error: 'Order not found' }, 404)
    }

    if (!order.stripe_payment_intent && !order.stripe_charge_id) {
      return c.json({ success: false, error: 'This order does not have a refundable Stripe payment reference.' }, 400)
    }

    const body = await c.req.json() as {
      amountCents?: number
      reason?: string
      note?: string
    }

    const requestedAmountCents = body.amountCents !== undefined
      ? Math.max(1, Math.floor(Number(body.amountCents || 0)))
      : Number(order.total_amount || 0) - Number(order.refunded_amount_cents || 0)
    const note = typeof body.note === 'string' ? body.note.trim() : ''
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, MAX_REFUND_REASON_LENGTH) : ''

    if (!Number.isFinite(requestedAmountCents) || requestedAmountCents <= 0) {
      return c.json({ success: false, error: 'Refund amount must be greater than zero.' }, 400)
    }

    const remainingRefundable = Math.max(0, Number(order.total_amount || 0) - Number(order.refunded_amount_cents || 0))
    if (requestedAmountCents > remainingRefundable) {
      return c.json({ success: false, error: 'Refund amount exceeds the remaining refundable total.' }, 400)
    }

    const stripe = getStripe(c.env.STRIPE_SECRET_KEY)
    const refund = await stripe.refunds.create({
      ...(order.stripe_payment_intent
        ? { payment_intent: order.stripe_payment_intent }
        : { charge: order.stripe_charge_id }),
      amount: requestedAmountCents,
      metadata: {
        order_id: order.id,
        order_number: order.order_number || '',
        initiated_by: user.userId,
        note,
      },
      ...(reason ? { reason: ['duplicate', 'fraudulent', 'requested_by_customer'].includes(reason) ? reason as Stripe.RefundCreateParams.Reason : 'requested_by_customer' } : {}),
    })

    await c.env.DB.prepare(`
      INSERT INTO order_refunds (
        id, order_id, stripe_refund_id, stripe_charge_id, amount_cents, currency, status, reason, initiated_by, metadata, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      ON CONFLICT(stripe_refund_id) DO UPDATE SET
        stripe_charge_id = excluded.stripe_charge_id,
        amount_cents = excluded.amount_cents,
        currency = excluded.currency,
        status = excluded.status,
        reason = excluded.reason,
        initiated_by = excluded.initiated_by,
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
      refund.reason || reason || null,
      user.userId,
      JSON.stringify({ note: note || null, requestedAmountCents }),
    ).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'order.refund_create',
      targetType: 'order',
      targetId: order.id,
      details: {
        refundId: refund.id,
        amountCents: refund.amount,
        status: refund.status,
        reason: refund.reason || reason || null,
      },
      ...getRequestMeta(c),
    })

    return c.json({
      success: true,
      data: {
        refundId: refund.id,
        amount: refund.amount / 100,
        currency: refund.currency || order.currency || 'usd',
        status: refund.status || 'pending',
      },
      message: 'Refund request submitted to Stripe. Final order state will reconcile from webhook events.',
    })
  } catch (error: any) {
    console.error('Create refund error:', error)
    return c.json({ success: false, error: error.message || 'Failed to create refund' }, 500)
  }
})

// POST /orders/track - Public tracking lookup with secondary verification
orderRoutes.post('/track', async (c) => {
  try {
    const body = await c.req.json().catch(() => ({})) as {
      lookup?: string
      email?: string
      postalCode?: string
    }
    const lookup = normalizeTrackingLookup(body.lookup || '')

    if (!lookup) {
      return c.json({ success: false, error: 'Order or tracking number is required' }, 400)
    }

    if (!normalizeVerificationValue(body.email) && !normalizeVerificationValue(body.postalCode)) {
      return c.json({ success: false, error: 'Email or postal code is required to track this order' }, 400)
    }

    const order = await findTrackableOrder(c.env.DB, lookup)

    if (!order) {
      return c.json({ success: false, error: 'Order not found' }, 404)
    }

    if (!hasTrackingVerification(order, body.email, body.postalCode)) {
      return c.json({ success: false, error: 'Order verification failed' }, 403)
    }

    return c.json({
      success: true,
      data: buildPublicTrackingData(order),
    })
  } catch (error) {
    console.error('Track order error:', error)
    return c.json({ success: false, error: 'Failed to fetch tracking info' }, 500)
  }
})

// GET /orders/track/:lookup - Compatibility route; still requires verification query params
orderRoutes.get('/track/:lookup', async (c) => {
  try {
    const lookup = normalizeTrackingLookup(c.req.param('lookup'))
    const email = c.req.query('email')
    const postalCode = c.req.query('postalCode') || c.req.query('zip')

    if (!email && !postalCode) {
      return c.json({ success: false, error: 'Email or postal code is required to track this order' }, 400)
    }

    const order = await findTrackableOrder(c.env.DB, lookup)
    if (!order) {
      return c.json({ success: false, error: 'Order not found' }, 404)
    }

    if (!hasTrackingVerification(order, email, postalCode)) {
      return c.json({ success: false, error: 'Order verification failed' }, 403)
    }

    return c.json({ success: true, data: buildPublicTrackingData(order) })
  } catch (error) {
    console.error('Track order error:', error)
    return c.json({ success: false, error: 'Failed to fetch tracking info' }, 500)
  }
})

export default orderRoutes
