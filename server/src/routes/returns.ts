import { Hono } from 'hono'
import { Resend } from 'resend'
import { authenticate, requireManager } from '../middleware/auth'
import type { AppEnv } from '../types/app'
import { getRequestMeta, logAudit } from '../utils/audit'
import { escapeHtml } from '../utils/text'

const RETURN_ELIGIBLE_STATUSES = ['paid', 'processing', 'shipped', 'delivered']
const DEFAULT_RETURN_WINDOW_DAYS = 30
const MIN_REASON_LENGTH = 10
const MAX_REASON_LENGTH = 500
const MAX_RETURN_NOTES_LENGTH = 1000

export const returnsRoutes = new Hono<AppEnv>()

function isReturnEligible(order: any) {
  if (!RETURN_ELIGIBLE_STATUSES.includes(order.status)) {
    return false
  }

  const deliveredAt = order.delivered_at ? new Date(order.delivered_at) : null
  const createdAt = order.created_at ? new Date(order.created_at) : null
  const referenceDate = deliveredAt || createdAt
  if (!referenceDate) {
    return false
  }

  const cutoff = new Date(referenceDate.getTime() + DEFAULT_RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000)
  return Date.now() <= cutoff.getTime()
}

// POST /returns - Customer submits a return request
returnsRoutes.post('/', authenticate, async (c) => {
  try {
    const user = c.get('user')
    const { orderId, reason, notes } = await c.req.json() as { orderId?: string; reason?: string; notes?: string }

    const normalizedReason = typeof reason === 'string' ? reason.trim() : ''
    const normalizedNotes = typeof notes === 'string' ? notes.trim() : ''

    if (!orderId || normalizedReason.length < MIN_REASON_LENGTH || normalizedReason.length > MAX_REASON_LENGTH) {
      return c.json({ success: false, error: `Reason must be between ${MIN_REASON_LENGTH} and ${MAX_REASON_LENGTH} characters` }, 400)
    }
    if (normalizedNotes.length > MAX_RETURN_NOTES_LENGTH) {
      return c.json({ success: false, error: 'Return notes are too long' }, 400)
    }

    const order = await c.env.DB.prepare(
      'SELECT * FROM orders WHERE id = ? AND customer_email = ?'
    ).bind(orderId, user.email).first() as any

    if (!order) {
      return c.json({ success: false, error: 'Order not found' }, 404)
    }
    if (!isReturnEligible(order)) {
      return c.json({ success: false, error: 'This order is not eligible for a return anymore' }, 400)
    }

    const existing = await c.env.DB.prepare(
      'SELECT id FROM return_requests WHERE order_id = ?'
    ).bind(orderId).first()

    if (existing) {
      return c.json({ success: false, error: 'Return request already exists for this order' }, 400)
    }

    const id = crypto.randomUUID()
    await c.env.DB.prepare(`
      INSERT INTO return_requests (id, order_id, user_id, email, reason, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `).bind(id, orderId, user.userId, user.email, normalizedReason, normalizedNotes || null).run()

    try {
      const resend = new Resend(c.env.RESEND_API_KEY)
      const escapedReason = escapeHtml(normalizedReason)
      const escapedNotes = normalizedNotes ? escapeHtml(normalizedNotes) : ''
      const escapedOrderNumber = escapeHtml(order.order_number)
      await Promise.all([
        resend.emails.send({
          from: 'RESILIENT <noreply@example.com>',
          replyTo: 'noreply@example.com',
          to: user.email,
          subject: `Return Request Received - Order #${order.order_number}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#000;color:#fff;padding:40px;">
              <div style="text-align:center;margin-bottom:32px;">
                <img src="https://example.com/main-logo.png" alt="RESILIENT" style="height:60px;">
              </div>
              <h2 style="text-align:center;">Return Request Received</h2>
              <p>We've received your return request for Order #${escapedOrderNumber}.</p>
              <p><strong>Reason:</strong> ${escapedReason}</p>
              <p>Our team will review your request and get back to you within 1-2 business days.</p>
            </div>
          `,
        }),
        resend.emails.send({
          from: 'RESILIENT <noreply@example.com>',
          to: 'support@example.com',
          replyTo: user.email,
          subject: `New Return Request - Order #${order.order_number}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#000;color:#fff;padding:40px;">
              <h2>New Return Request</h2>
              <p><strong>Order:</strong> ${escapedOrderNumber}</p>
              <p><strong>Email:</strong> ${escapeHtml(user.email)}</p>
              <p><strong>Reason:</strong> ${escapedReason}</p>
              ${normalizedNotes ? `<p><strong>Notes:</strong> ${escapedNotes}</p>` : ''}
            </div>
          `,
        }),
      ])
    } catch (emailError) {
      console.error('Failed to send return emails:', emailError)
    }

    return c.json({
      success: true,
      data: { id, orderId, status: 'pending' },
      message: 'Return request submitted successfully',
    })
  } catch (error) {
    console.error('Submit return request error:', error)
    return c.json({ success: false, error: 'Failed to submit return request' }, 500)
  }
})

// GET /returns - Customer gets their return requests
returnsRoutes.get('/', authenticate, async (c) => {
  try {
    const user = c.get('user')
    const { results } = await c.env.DB.prepare(`
      SELECT r.*, o.order_number
      FROM return_requests r
      JOIN orders o ON r.order_id = o.id
      WHERE r.email = ?
      ORDER BY r.created_at DESC
    `).bind(user.email).all()

    return c.json({ success: true, data: results || [] })
  } catch (error) {
    console.error('Get returns error:', error)
    return c.json({ success: false, error: 'Failed to fetch return requests' }, 500)
  }
})

// GET /returns/admin - Admin gets all return requests
returnsRoutes.get('/admin', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const status = c.req.query('status')
    let query = `
      SELECT r.*, o.order_number, o.total_amount, o.items
      FROM return_requests r
      JOIN orders o ON r.order_id = o.id
    `
    const params: any[] = []

    if (status && status !== 'all') {
      query += ' WHERE r.status = ?'
      params.push(status)
    }

    query += ' ORDER BY r.created_at DESC LIMIT 100'
    const { results } = params.length
      ? await c.env.DB.prepare(query).bind(...params).all()
      : await c.env.DB.prepare(query).all()

    const counts = await c.env.DB.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
      FROM return_requests
    `).first() as any

    return c.json({ success: true, data: results || [], counts })
  } catch (error) {
    console.error('Get admin returns error:', error)
    return c.json({ success: false, error: 'Failed to fetch return requests' }, 500)
  }
})

// PUT /returns/:id - Admin updates return request
returnsRoutes.put('/:id', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const id = c.req.param('id')
    const { status, adminNotes } = await c.req.json() as { status?: string; adminNotes?: string }
    const normalizedNotes = typeof adminNotes === 'string' ? adminNotes.trim() : ''

    if (!status || !['pending', 'approved', 'rejected', 'completed'].includes(status)) {
      return c.json({ success: false, error: 'Invalid status' }, 400)
    }
    if (normalizedNotes.length > MAX_RETURN_NOTES_LENGTH) {
      return c.json({ success: false, error: 'Admin notes are too long' }, 400)
    }

    const returnReq = await c.env.DB.prepare(`
      SELECT r.*, o.order_number, o.customer_email
      FROM return_requests r
      JOIN orders o ON r.order_id = o.id
      WHERE r.id = ?
    `).bind(id).first() as any

    if (!returnReq) {
      return c.json({ success: false, error: 'Return request not found' }, 404)
    }

    await c.env.DB.prepare(`
      UPDATE return_requests
      SET status = ?, admin_notes = ?, updated_at = datetime('now')
      WHERE id = ?
    `).bind(status, normalizedNotes || null, id).run()

    let statusMessage = ''
    if (status === 'approved') {
      statusMessage = 'Your return has been approved. Please ship your item(s) back to us within 7 days.'
    } else if (status === 'rejected') {
      statusMessage = 'Unfortunately, we were unable to approve your return request.'
    } else if (status === 'completed') {
      statusMessage = 'Your return has been completed. Any refund or store credit will be handled manually by our team.'
    }

    try {
      if (statusMessage) {
        const resend = new Resend(c.env.RESEND_API_KEY)
        const escapedOrderNumber = escapeHtml(returnReq.order_number)
        const escapedStatus = escapeHtml(status.toUpperCase())
        const escapedNotes = normalizedNotes ? escapeHtml(normalizedNotes) : ''
        await resend.emails.send({
          from: 'RESILIENT <noreply@example.com>',
          replyTo: 'noreply@example.com',
          to: returnReq.email,
          subject: `Return Update - Order #${returnReq.order_number}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#000;color:#fff;padding:40px;">
              <div style="text-align:center;margin-bottom:32px;">
                <img src="https://example.com/main-logo.png" alt="RESILIENT" style="height:60px;">
              </div>
              <h2 style="text-align:center;">Return Request Update</h2>
              <p style="text-align:center;font-size:14px;color:#888;">Order #${escapedOrderNumber}</p>
              <div style="background:#111;padding:20px;margin:24px 0;border:1px solid #333;">
                <p style="margin:0;"><strong>Status:</strong> ${escapedStatus}</p>
              </div>
              <p>${escapeHtml(statusMessage)}</p>
              ${normalizedNotes ? `<p style="color:#888;"><strong>Note:</strong> ${escapedNotes}</p>` : ''}
            </div>
          `,
        })
      }
    } catch (emailError) {
      console.error('Failed to send return update email:', emailError)
    }

    const auditAction = status === 'approved'
      ? 'return.approve'
      : status === 'completed'
        ? 'return.complete'
        : 'return.reject'
    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: auditAction,
      targetType: 'return_request',
      targetId: id,
      details: { status, adminNotes: normalizedNotes || null },
      ...getRequestMeta(c),
    })

    return c.json({
      success: true,
      message: status === 'completed' ? 'Return request marked complete. Refund is handled externally.' : `Return request ${status}`,
      data: { id, status, refundHandledExternally: status === 'completed' },
    })
  } catch (error) {
    console.error('Update return error:', error)
    return c.json({ success: false, error: 'Failed to update return request' }, 500)
  }
})

export default returnsRoutes
