import { Resend } from 'resend'
import { generateId } from './auth'
import { renderBrandedEmail, renderInfoPanel, renderPlainTextEmail } from './emailTemplates'
import { parseOrderItems, parseStoredShippingAddress } from './orders'
import { escapeHtml } from './text'

const RECEIPT_FROM = 'RESILIENT <noreply@example.com>'
const RECEIPT_REPLY_TO = 'noreply@example.com'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_EMAIL_ERROR_LENGTH = 1000

export type ReceiptEmailOrder = {
  id: string
  order_number?: string | null
  customer_email?: string | null
  customer_name?: string | null
  shipping_address?: string | null
  total_amount?: number | null
  items?: string | null
}

type ReceiptEmailEnv = {
  DB: D1Database
  RESEND_API_KEY: string
  FRONTEND_URL: string
}

type ReceiptEmailContext = {
  customerEmail?: string | null
  customerName?: string | null
  amountTotalCents?: number | null
}

export type ReceiptEmailSendOptions = ReceiptEmailContext & {
  recipients?: string[]
  emailType?: 'order_receipt' | 'test_receipt'
  subjectPrefix?: string
  metadata?: Record<string, unknown>
}

export type ReceiptEmailSendResult = {
  recipient: string
  status: 'sent' | 'failed'
  resendMessageId: string | null
  error: string | null
}

export function normalizeReceiptRecipients(input: unknown, fallback?: string | null) {
  const values = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? [input]
      : []
  const candidates = values.length > 0 ? values : fallback ? [fallback] : []
  const normalized = candidates
    .map((value) => String(value || '').trim().toLowerCase())
    .filter(Boolean)

  const recipients = Array.from(new Set(normalized.filter((value) => EMAIL_PATTERN.test(value))))
  const invalidRecipients = Array.from(new Set(normalized.filter((value) => !EMAIL_PATTERN.test(value))))

  return { recipients, invalidRecipients }
}

function truncateEmailError(error: unknown) {
  const raw = error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : JSON.stringify(error || 'Unknown email error')
  return raw.slice(0, MAX_EMAIL_ERROR_LENGTH)
}

function getOrderNumber(order: ReceiptEmailOrder) {
  return order.order_number || order.id
}

function getDisplayCustomerName(order: ReceiptEmailOrder, context?: ReceiptEmailContext) {
  return context?.customerName || order.customer_name || 'Customer'
}

function getReceiptAmount(order: ReceiptEmailOrder, context?: ReceiptEmailContext) {
  if (typeof context?.amountTotalCents === 'number' && Number.isFinite(context.amountTotalCents)) {
    return context.amountTotalCents / 100
  }
  return Number(order.total_amount || 0) / 100
}

function buildShippingLines(order: ReceiptEmailOrder, context?: ReceiptEmailContext) {
  const shippingAddress = parseStoredShippingAddress(order.shipping_address)
  if (!shippingAddress) {
    return []
  }

  return [
    shippingAddress.name || context?.customerName || order.customer_name || null,
    shippingAddress.line1 || null,
    shippingAddress.line2 || null,
    [shippingAddress.city, shippingAddress.state, shippingAddress.postal_code].filter(Boolean).join(', '),
    shippingAddress.country || null,
  ].filter((line): line is string => Boolean(line))
}

export function buildOrderReceiptEmail(order: ReceiptEmailOrder, options: ReceiptEmailSendOptions = {}) {
  const orderNumber = getOrderNumber(order)
  const customerName = getDisplayCustomerName(order, options)
  const customerFirstName = customerName.trim().split(/\s+/)[0] || 'Customer'
  const totalAmount = getReceiptAmount(order, options)
  const confirmationItems = parseOrderItems(order.items)
  const shippingLines = buildShippingLines(order, options)
  const frontendUrl = typeof options.metadata?.frontendUrl === 'string'
    ? options.metadata.frontendUrl.replace(/\/$/, '')
    : ''
  const resolvedTrackUrl = frontendUrl
    ? `${frontendUrl}/track/${encodeURIComponent(orderNumber)}`
    : ''

  const itemsHtml = confirmationItems.map((item) => `
    <tr>
      <td style="padding:16px 0;border-bottom:1px solid #2a2a30;">
        ${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name || 'Item')}" style="width:82px;height:82px;object-fit:cover;border:1px solid #2a2a30;">` : '<div style="width:82px;height:82px;background:#202026;border:1px solid #2a2a30;"></div>'}
      </td>
      <td style="padding:16px 14px;border-bottom:1px solid #2a2a30;vertical-align:top;color:#ffffff;">
        <div style="font-weight:800;font-size:16px;">${escapeHtml(item.name || 'Item')}</div>
        ${(item.color || item.size) ? `<div style="color:#a1a1aa;margin-top:5px;font-size:13px;">${escapeHtml(item.color || '')}${item.color && item.size ? ' / ' : ''}${escapeHtml(item.size || '')}</div>` : ''}
        <div style="color:#a1a1aa;margin-top:5px;font-size:13px;">Qty: ${Number(item.quantity || 1)}</div>
      </td>
      <td style="padding:16px 0;border-bottom:1px solid #2a2a30;text-align:right;vertical-align:top;font-weight:800;color:#ffffff;">
        $${((Number(item.price || 0)) * Number(item.quantity || 1)).toFixed(2)}
      </td>
    </tr>
  `).join('')

  const shippingHtml = shippingLines.length > 0
    ? renderInfoPanel('Shipping To', `
        <p style="margin:0;color:#ffffff;font-size:15px;line-height:1.7;">
          ${shippingLines.map((line) => escapeHtml(line)).join('<br>')}
        </p>
      `)
    : ''
  const orderNumberHtml = renderInfoPanel('Order Number', `
    <p style="margin:0;font-size:22px;line-height:1.3;font-weight:900;letter-spacing:0.12em;color:#ffffff;">${escapeHtml(orderNumber)}</p>
  `)
  const itemsPanel = renderInfoPanel('Items Ordered', `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;">
      ${itemsHtml}
      <tr>
        <td colspan="2" style="padding:18px 12px 0 0;text-align:right;font-weight:800;color:#ffffff;">Total</td>
        <td style="padding:18px 0 0 0;text-align:right;font-size:22px;font-weight:900;color:#ffffff;">$${totalAmount.toFixed(2)}</td>
      </tr>
    </table>
  `)
  const preheader = `Thank you for your purchase, ${customerFirstName}.`
  const subject = `${options.subjectPrefix || ''}Order Confirmed - ${orderNumber}`

  return {
    from: RECEIPT_FROM,
    replyTo: RECEIPT_REPLY_TO,
    subject,
    html: renderBrandedEmail({
      title: 'Order Confirmed',
      eyebrow: options.emailType === 'test_receipt' ? 'Receipt Test' : 'Receipt',
      preheader,
      bodyHtml: `${orderNumberHtml}${itemsPanel}${shippingHtml}`,
      button: resolvedTrackUrl ? { label: 'Track Order', url: resolvedTrackUrl } : undefined,
    }),
    text: renderPlainTextEmail('Order Confirmed', [
      preheader,
      `Order Number: ${orderNumber}`,
      'Items Ordered:',
      ...confirmationItems.map((item) => {
        const variant = [item.color, item.size].filter(Boolean).join(' / ')
        return `- ${item.name || 'Item'}${variant ? ` (${variant})` : ''} x ${Number(item.quantity || 1)} - $${((Number(item.price || 0)) * Number(item.quantity || 1)).toFixed(2)}`
      }),
      `Total: $${totalAmount.toFixed(2)}`,
      shippingLines.length > 0 ? `Shipping To: ${shippingLines.join(', ')}` : null,
      resolvedTrackUrl ? `Track Order: ${resolvedTrackUrl}` : null,
    ]),
  }
}

async function recordEmailAttempt(
  env: ReceiptEmailEnv,
  params: {
    orderId: string | null
    emailType: string
    recipient: string
    status: 'sent' | 'failed'
    resendMessageId?: string | null
    errorMessage?: string | null
    metadata?: Record<string, unknown>
  },
) {
  try {
    await env.DB.prepare(`
      INSERT INTO order_email_attempts (
        id, order_id, email_type, recipient, status, resend_message_id, error_message, metadata, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).bind(
      generateId('email'),
      params.orderId,
      params.emailType,
      params.recipient,
      params.status,
      params.resendMessageId || null,
      params.errorMessage || null,
      params.metadata ? JSON.stringify(params.metadata) : null,
    ).run()
  } catch (error) {
    console.error('Failed to log order email attempt:', error)
  }
}

export async function sendOrderReceiptEmails(
  env: ReceiptEmailEnv,
  order: ReceiptEmailOrder,
  options: ReceiptEmailSendOptions = {},
) {
  const { recipients } = normalizeReceiptRecipients(options.recipients, options.customerEmail || order.customer_email)
  if (recipients.length === 0) {
    return [] satisfies ReceiptEmailSendResult[]
  }

  const email = buildOrderReceiptEmail(order, {
    ...options,
    metadata: {
      ...(options.metadata || {}),
      frontendUrl: env.FRONTEND_URL,
    },
  })
  const resend = new Resend(env.RESEND_API_KEY)
  const results: ReceiptEmailSendResult[] = []

  for (const recipient of recipients) {
    try {
      const response = await resend.emails.send({
        from: email.from,
        replyTo: email.replyTo,
        to: recipient,
        subject: email.subject,
        html: email.html,
        text: email.text,
      })
      const resendError = (response as { error?: { message?: string } | string | null }).error
      if (resendError) {
        const errorMessage = truncateEmailError(resendError)
        const result = { recipient, status: 'failed' as const, resendMessageId: null, error: errorMessage }
        results.push(result)
        await recordEmailAttempt(env, {
          orderId: options.emailType === 'test_receipt' ? null : order.id,
          emailType: options.emailType || 'order_receipt',
          recipient,
          status: 'failed',
          errorMessage,
          metadata: options.metadata,
        })
        continue
      }

      const resendMessageId = (response as { data?: { id?: string } | null })?.data?.id
        || (response as { id?: string })?.id
        || null
      const result = { recipient, status: 'sent' as const, resendMessageId, error: null }
      results.push(result)
      await recordEmailAttempt(env, {
        orderId: options.emailType === 'test_receipt' ? null : order.id,
        emailType: options.emailType || 'order_receipt',
        recipient,
        status: 'sent',
        resendMessageId,
        metadata: options.metadata,
      })
    } catch (error) {
      const errorMessage = truncateEmailError(error)
      const result = { recipient, status: 'failed' as const, resendMessageId: null, error: errorMessage }
      results.push(result)
      await recordEmailAttempt(env, {
        orderId: options.emailType === 'test_receipt' ? null : order.id,
        emailType: options.emailType || 'order_receipt',
        recipient,
        status: 'failed',
        errorMessage,
        metadata: options.metadata,
      })
    }
  }

  return results
}
