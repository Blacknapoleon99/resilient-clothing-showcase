import { Hono } from 'hono'
import Stripe from 'stripe'
import { Resend } from 'resend'
import { z } from 'zod'
import { generateId } from '../utils/auth'
import { requireManager } from '../middleware/auth'
import { escapeHtml } from '../utils/text'
import {
  applyClientContextToCheckoutSession,
  clientContextSchema,
  resolveClientRedirectTargets,
} from '../utils/mobileRedirects'

type Bindings = {
  DB: D1Database
  JWT_SECRET: string
  IMAGES: R2Bucket
  STRIPE_SECRET_KEY: string
  FRONTEND_URL: string
  RESEND_API_KEY: string
  API_URL?: string
}

type DepositTier = 'small' | 'medium' | 'large'

type ServiceRequestRecord = {
  id: string
  draft_id: string
  full_name: string
  email: string
  phone: string
  company_name: string | null
  website_url: string | null
  instagram_handle: string | null
  service_type: string
  deposit_tier: DepositTier
  deposit_amount_cents: number
  project_timeline: string | null
  project_summary: string
  deliverables: string | null
  inspiration_notes: string | null
  additional_notes: string | null
  status: 'checkout_created' | 'paid'
  stripe_session_id: string | null
  stripe_payment_intent: string | null
  created_at: string
}

type ServiceRequestUploadRecord = {
  id: string
  request_id: string | null
  filename: string
  original_name: string
  mime_type: string
  size: number
  url: string
  created_at: string
}

const depositTierConfig: Record<DepositTier, { amountCents: number; lineItemName: string; label: string }> = {
  small: { amountCents: 50000, lineItemName: 'Creative Deposit - Small Project', label: 'Small Project' },
  medium: { amountCents: 150000, lineItemName: 'Creative Deposit - Medium Project', label: 'Medium Project' },
  large: { amountCents: 300000, lineItemName: 'Creative Deposit - Large Project', label: 'Large Project' },
}

const allowedReferenceMimeTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxReferenceFileSize = 10 * 1024 * 1024
const maxReferenceUploads = 6

const serviceRequestSchema = z.object({
  draftId: z.string().trim().min(8).max(100),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().min(7).max(40),
  companyName: z.string().trim().max(160).optional(),
  websiteUrl: z.string().trim().url().max(255).optional(),
  instagramHandle: z.string().trim().max(120).optional(),
  serviceType: z.enum(['web_design', 'graphic_design', 'web_and_graphic_design', 'creative_direction']),
  depositTier: z.enum(['small', 'medium', 'large']),
  projectTimeline: z.string().trim().max(160).optional(),
  projectSummary: z.string().trim().min(20).max(4000),
  deliverables: z.string().trim().max(2000).optional(),
  inspirationNotes: z.string().trim().max(3000).optional(),
  additionalNotes: z.string().trim().max(3000).optional(),
  referenceIds: z.array(z.string().trim().min(1)).max(maxReferenceUploads).optional().default([]),
  clientContext: clientContextSchema.optional(),
})

export const serviceRequestRoutes = new Hono<{ Bindings: Bindings }>()

function getStripe(secretKey: string) {
  return new Stripe(secretKey, {
    apiVersion: '2024-09-30.acacia' as any,
  })
}

function getExtension(filename: string) {
  return filename.split('.').pop()?.toLowerCase() || 'jpg'
}

function resolveMediaBaseUrl(requestUrl: string, configuredOrigin?: string) {
  const requestOrigin = new URL(requestUrl).origin
  if (requestOrigin) return requestOrigin
  if (configuredOrigin?.trim()) return configuredOrigin.replace(/\/+$/, '')
  return 'http://localhost:8787'
}

function formatServiceTypeLabel(serviceType: string) {
  switch (serviceType) {
    case 'web_design':
      return 'Web Design'
    case 'graphic_design':
      return 'Graphic Design'
    case 'web_and_graphic_design':
      return 'Web + Graphic Design'
    case 'creative_direction':
      return 'Creative Direction'
    default:
      return serviceType.replace(/_/g, ' ')
  }
}

function nullableValue(value?: string | null) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function isServiceRequestsSchemaMissing(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || '')
  return message.includes('no such table: service_requests') || message.includes('no such table: service_request_uploads')
}

async function getBusinessEmail(env: Bindings) {
  let toEmail = 'support@example.com'
  try {
    const row = await env.DB.prepare('SELECT value FROM site_content WHERE key = ?').bind('footer_links').first() as any
    if (row?.value) {
      const parsed = JSON.parse(row.value)
      if (parsed?.emailAddress) {
        toEmail = String(parsed.emailAddress)
      }
    }
  } catch {}
  return toEmail
}

async function getUploadsForRequest(env: Bindings, requestId: string) {
  const { results } = await env.DB.prepare(
    `SELECT id, request_id, filename, original_name, mime_type, size, url, created_at
     FROM service_request_uploads
     WHERE request_id = ?
     ORDER BY created_at ASC`
  ).bind(requestId).all() as { results: ServiceRequestUploadRecord[] }

  return results || []
}

async function sendServiceRequestEmails(env: Bindings, request: ServiceRequestRecord, uploads: ServiceRequestUploadRecord[]) {
  const resend = new Resend(env.RESEND_API_KEY)
  const businessEmail = await getBusinessEmail(env)
  const depositDetails = depositTierConfig[request.deposit_tier]
  const referenceLinks = uploads.length > 0
    ? uploads.map((upload) => `<li style="margin: 8px 0;"><a href="${escapeHtml(upload.url)}" style="color:#fff;">${escapeHtml(upload.original_name)}</a></li>`).join('')
    : '<li style="margin: 8px 0; color:#a1a1aa;">No reference images attached.</li>'
  const escapedName = escapeHtml(request.full_name)
  const escapedEmail = escapeHtml(request.email)
  const escapedPhone = escapeHtml(request.phone)
  const escapedCompany = escapeHtml(request.company_name || 'N/A')
  const escapedServiceType = escapeHtml(formatServiceTypeLabel(request.service_type))
  const escapedTimeline = escapeHtml(request.project_timeline || 'N/A')
  const escapedWebsite = escapeHtml(request.website_url || 'N/A')
  const escapedInstagram = escapeHtml(request.instagram_handle || 'N/A')
  const escapedSummary = escapeHtml(request.project_summary)
  const escapedDeliverables = escapeHtml(request.deliverables || 'N/A')
  const escapedInspiration = escapeHtml(request.inspiration_notes || 'N/A')
  const escapedNotes = escapeHtml(request.additional_notes || 'N/A')

  await resend.emails.send({
    from: 'RESILIENT <noreply@example.com>',
    to: businessEmail,
    replyTo: request.email,
    subject: `[Creative Deposit] ${request.full_name} - ${depositDetails.label}`,
    html: `
      <div style="font-family:Arial,sans-serif;background:#000;color:#fff;padding:32px;">
        <h2 style="margin:0 0 16px;">New Creative Deposit</h2>
        <p><strong>Name:</strong> ${escapedName}</p>
        <p><strong>Email:</strong> ${escapedEmail}</p>
        <p><strong>Phone:</strong> ${escapedPhone}</p>
        <p><strong>Company:</strong> ${escapedCompany}</p>
        <p><strong>Service Type:</strong> ${escapedServiceType}</p>
        <p><strong>Deposit:</strong> $${(request.deposit_amount_cents / 100).toLocaleString()} (${depositDetails.label})</p>
        <p><strong>Timeline:</strong> ${escapedTimeline}</p>
        <p><strong>Website:</strong> ${escapedWebsite}</p>
        <p><strong>Instagram:</strong> ${escapedInstagram}</p>
        <h3 style="margin-top:24px;">Project Summary</h3>
        <p style="white-space:pre-wrap;line-height:1.6;">${escapedSummary}</p>
        <h3 style="margin-top:24px;">Deliverables</h3>
        <p style="white-space:pre-wrap;line-height:1.6;">${escapedDeliverables}</p>
        <h3 style="margin-top:24px;">Inspiration Notes</h3>
        <p style="white-space:pre-wrap;line-height:1.6;">${escapedInspiration}</p>
        <h3 style="margin-top:24px;">Additional Notes</h3>
        <p style="white-space:pre-wrap;line-height:1.6;">${escapedNotes}</p>
        <h3 style="margin-top:24px;">Reference Uploads</h3>
        <ul style="padding-left:18px;">${referenceLinks}</ul>
      </div>
    `,
  })

  await resend.emails.send({
    from: 'RESILIENT <noreply@example.com>',
    to: request.email,
    replyTo: businessEmail,
    subject: 'Creative deposit received',
    html: `
      <div style="font-family:Arial,sans-serif;background:#000;color:#fff;padding:32px;">
        <h2 style="margin:0 0 16px;">Deposit Confirmed</h2>
        <p>Hi ${escapeHtml(request.full_name.split(' ')[0] || 'there')},</p>
        <p style="line-height:1.6;">We received your ${escapeHtml(depositDetails.label.toLowerCase())} creative deposit for ${escapedServiceType}.</p>
        <p style="line-height:1.6;">Amount paid: <strong>$${(request.deposit_amount_cents / 100).toLocaleString()} USD</strong></p>
        <p style="line-height:1.6;">This deposit is non-refundable and is applied toward the final approved invoice.</p>
        <p style="line-height:1.6;">If you need to add context before kickoff, reply to this email and we will attach it to the request.</p>
      </div>
    `,
  })
}

export async function handleServiceRequestPaymentSuccess(env: Bindings, session: Stripe.Checkout.Session) {
  const requestId = session.metadata?.service_request_id
  if (!requestId) return

  const request = await env.DB.prepare('SELECT * FROM service_requests WHERE id = ?').bind(requestId).first() as ServiceRequestRecord | null
  if (!request || request.status === 'paid') return

  await env.DB.prepare(
    `UPDATE service_requests
     SET status = 'paid',
         stripe_session_id = ?,
         stripe_payment_intent = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).bind(
    session.id,
    session.payment_intent ? String(session.payment_intent) : null,
    requestId,
  ).run()

  const refreshedRequest = await env.DB.prepare('SELECT * FROM service_requests WHERE id = ?').bind(requestId).first() as ServiceRequestRecord | null
  if (!refreshedRequest) return

  const uploads = await getUploadsForRequest(env, requestId)
  try {
    await sendServiceRequestEmails(env, refreshedRequest, uploads)
  } catch (emailError) {
    console.error('Failed to send creative deposit emails:', emailError)
  }
}

export async function cleanupStaleServiceRequestUploads(env: Bindings) {
  const { results } = await env.DB.prepare(
    `SELECT id, filename
     FROM service_request_uploads
     WHERE request_id IS NULL
     AND datetime(created_at) < datetime('now', '-7 days')
     LIMIT 100`
  ).all() as { results: Array<{ id: string; filename: string }> }

  for (const upload of results || []) {
    try {
      await env.IMAGES.delete(upload.filename)
    } catch (storageError) {
      console.error('Failed to delete orphaned reference image from R2:', storageError)
    }

    await env.DB.prepare('DELETE FROM service_request_uploads WHERE id = ?').bind(upload.id).run()
  }

  return { deleted: results?.length || 0 }
}

serviceRequestRoutes.post('/upload-reference', async (c) => {
  try {
    const formData = await c.req.formData()
    const draftId = String(formData.get('draftId') || '').trim()
    const file = formData.get('file') as File | null

    if (!draftId || draftId.length < 8) {
      return c.json({ success: false, error: 'Valid draftId is required.' }, 400)
    }

    if (!file) {
      return c.json({ success: false, error: 'No file provided.' }, 400)
    }

    if (!allowedReferenceMimeTypes.includes(file.type)) {
      return c.json({ success: false, error: 'Invalid file type. Allowed: JPG, PNG, WebP.' }, 400)
    }

    if (file.size > maxReferenceFileSize) {
      return c.json({ success: false, error: 'File too large. Max 10 MB per image.' }, 400)
    }

    const existingCount = await c.env.DB.prepare(
      'SELECT COUNT(*) as total FROM service_request_uploads WHERE draft_id = ? AND request_id IS NULL'
    ).bind(draftId).first() as { total: number } | null

    if ((existingCount?.total || 0) >= maxReferenceUploads) {
      return c.json({ success: false, error: `Maximum ${maxReferenceUploads} reference uploads per request.` }, 400)
    }

    const id = generateId('service-upload')
    const ext = getExtension(file.name)
    const filename = `service-requests/${id}.${ext}`
    const buffer = await file.arrayBuffer()
    await c.env.IMAGES.put(filename, buffer, {
      httpMetadata: { contentType: file.type || 'application/octet-stream' },
      customMetadata: { originalName: file.name, draftId },
    })

    const baseUrl = resolveMediaBaseUrl(c.req.url, c.env.API_URL)
    const url = `${baseUrl}/media/${filename}`

    await c.env.DB.prepare(
      `INSERT INTO service_request_uploads
       (id, draft_id, request_id, filename, original_name, mime_type, size, url)
       VALUES (?, ?, NULL, ?, ?, ?, ?, ?)`
    ).bind(id, draftId, filename, file.name, file.type, file.size, url).run()

    return c.json({
      success: true,
      data: {
        id,
        draftId,
        url,
        originalName: file.name,
        mimeType: file.type,
        size: file.size,
      },
    }, 201)
  } catch (error) {
    console.error('Upload creative reference error:', error)
    return c.json({ success: false, error: 'Failed to upload reference image.' }, 500)
  }
})

serviceRequestRoutes.delete('/upload-reference/:id', async (c) => {
  try {
    let draftId = ''
    try {
      const body = await c.req.json()
      draftId = String(body?.draftId || '').trim()
    } catch {}

    const id = c.req.param('id')
    const upload = await c.env.DB.prepare(
      'SELECT id, request_id, filename FROM service_request_uploads WHERE id = ? AND draft_id = ?'
    ).bind(id, draftId).first() as { id: string; request_id: string | null; filename: string } | null

    if (!upload) {
      return c.json({ success: false, error: 'Reference upload not found.' }, 404)
    }

    if (upload.request_id) {
      return c.json({ success: false, error: 'This reference is already attached to a submitted request.' }, 409)
    }

    await c.env.IMAGES.delete(upload.filename)
    await c.env.DB.prepare('DELETE FROM service_request_uploads WHERE id = ?').bind(id).run()
    return c.json({ success: true })
  } catch (error) {
    console.error('Delete creative reference error:', error)
    return c.json({ success: false, error: 'Failed to remove reference image.' }, 500)
  }
})

serviceRequestRoutes.post('/deposit-session', async (c) => {
  try {
    const payload = serviceRequestSchema.parse(await c.req.json())
    const referenceIds = Array.from(new Set(payload.referenceIds))
    const depositConfig = depositTierConfig[payload.depositTier]

    if (referenceIds.length > 0) {
      const placeholders = referenceIds.map(() => '?').join(', ')
      const { results } = await c.env.DB.prepare(
        `SELECT id FROM service_request_uploads
         WHERE draft_id = ?
         AND request_id IS NULL
         AND id IN (${placeholders})`
      ).bind(payload.draftId, ...referenceIds).all() as { results: Array<{ id: string }> }

      if ((results || []).length !== referenceIds.length) {
        return c.json({ success: false, error: 'One or more reference uploads are invalid for this draft.' }, 400)
      }
    }

    const requestId = generateId('service-request')
    await c.env.DB.prepare(
      `INSERT INTO service_requests
       (id, draft_id, full_name, email, phone, company_name, website_url, instagram_handle, service_type,
        deposit_tier, deposit_amount_cents, project_timeline, project_summary, deliverables, inspiration_notes,
        additional_notes, status, stripe_session_id, stripe_payment_intent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'checkout_created', NULL, NULL)`
    ).bind(
      requestId,
      payload.draftId,
      payload.fullName,
      payload.email,
      payload.phone,
      nullableValue(payload.companyName),
      nullableValue(payload.websiteUrl),
      nullableValue(payload.instagramHandle),
      payload.serviceType,
      payload.depositTier,
      depositConfig.amountCents,
      nullableValue(payload.projectTimeline),
      payload.projectSummary,
      nullableValue(payload.deliverables),
      nullableValue(payload.inspirationNotes),
      nullableValue(payload.additionalNotes),
    ).run()

    const frontendUrl = c.env.FRONTEND_URL.replace(/\/+$/, '')
    const stripe = getStripe(c.env.STRIPE_SECRET_KEY)
    const redirectTargets = resolveClientRedirectTargets(
      c.env.FRONTEND_URL,
      payload.clientContext,
      {
        successUrl: `${frontendUrl}/creative-services/success?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${frontendUrl}/creative-services?checkout_cancelled=1`,
      },
    )

    const sessionOptions: Stripe.Checkout.SessionCreateParams = {
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: payload.email,
      client_reference_id: requestId,
      success_url: redirectTargets.successUrl,
      cancel_url: redirectTargets.cancelUrl,
      metadata: {
        service_request_id: requestId,
        deposit_tier: payload.depositTier,
        service_type: payload.serviceType,
        client_channel: redirectTargets.channel,
      },
      payment_intent_data: {
        metadata: {
          service_request_id: requestId,
          deposit_tier: payload.depositTier,
        },
      },
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: depositConfig.lineItemName,
              description: `${formatServiceTypeLabel(payload.serviceType)} deposit for ${payload.fullName}`,
            },
            unit_amount: depositConfig.amountCents,
          },
          quantity: 1,
        },
      ],
    }

    applyClientContextToCheckoutSession(sessionOptions, redirectTargets)

    const session = await stripe.checkout.sessions.create(sessionOptions)

    await c.env.DB.prepare(
      'UPDATE service_requests SET stripe_session_id = ?, updated_at = datetime(\'now\') WHERE id = ?'
    ).bind(session.id, requestId).run()

    if (referenceIds.length > 0) {
      const placeholders = referenceIds.map(() => '?').join(', ')
      await c.env.DB.prepare(
        `UPDATE service_request_uploads
         SET request_id = ?
         WHERE draft_id = ?
         AND request_id IS NULL
         AND id IN (${placeholders})`
      ).bind(requestId, payload.draftId, ...referenceIds).run()
    }

    return c.json({
      success: true,
      data: {
        requestId,
        sessionId: session.id,
        url: session.url,
      },
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid request payload.', details: error.errors }, 400)
    }
    console.error('Create creative deposit session error:', error)
    return c.json({ success: false, error: error.message || 'Failed to create deposit session.' }, 500)
  }
})

serviceRequestRoutes.get('/checkout/:sessionId', async (c) => {
  try {
    const sessionId = c.req.param('sessionId')
    const request = await c.env.DB.prepare(
      'SELECT * FROM service_requests WHERE stripe_session_id = ?'
    ).bind(sessionId).first() as ServiceRequestRecord | null

    if (!request) {
      return c.json({ success: false, error: 'Creative deposit request not found.' }, 404)
    }

    const uploads = await getUploadsForRequest(c.env, request.id)
    let derivedStatus: 'checkout_created' | 'paid' = request.status

    try {
      const stripe = getStripe(c.env.STRIPE_SECRET_KEY)
      const session = await stripe.checkout.sessions.retrieve(sessionId)
      if (session.payment_status === 'paid') {
        derivedStatus = 'paid'
      }
    } catch (stripeError) {
      console.error('Failed to fetch Stripe session for creative request:', stripeError)
    }

    return c.json({
      success: true,
      data: {
        requestId: request.id,
        fullName: request.full_name,
        email: request.email,
        serviceType: request.service_type,
        depositTier: request.deposit_tier,
        depositAmount: request.deposit_amount_cents / 100,
        status: derivedStatus,
        references: uploads.map((upload) => ({
          id: upload.id,
          url: upload.url,
          originalName: upload.original_name,
        })),
      },
    })
  } catch (error) {
    console.error('Get creative deposit checkout error:', error)
    return c.json({ success: false, error: 'Failed to fetch creative deposit summary.' }, 500)
  }
})

serviceRequestRoutes.get('/admin', ...requireManager, async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      `SELECT * FROM service_requests
       ORDER BY created_at DESC
       LIMIT 200`
    ).all() as { results: ServiceRequestRecord[] }

    const requests = results || []
    const uploads = requests.length > 0
      ? await c.env.DB.prepare(
        `SELECT id, request_id, filename, original_name, mime_type, size, url, created_at
         FROM service_request_uploads
         WHERE request_id IS NOT NULL
         ORDER BY created_at ASC`
      ).all() as { results: ServiceRequestUploadRecord[] }
      : { results: [] as ServiceRequestUploadRecord[] }

    const uploadsByRequest = new Map<string, ServiceRequestUploadRecord[]>()
    for (const upload of uploads.results || []) {
      if (!upload.request_id) continue
      const existing = uploadsByRequest.get(upload.request_id) || []
      existing.push(upload)
      uploadsByRequest.set(upload.request_id, existing)
    }

    return c.json({
      success: true,
      data: requests.map((request) => ({
        id: request.id,
        fullName: request.full_name,
        email: request.email,
        phone: request.phone,
        companyName: request.company_name,
        serviceType: request.service_type,
        depositTier: request.deposit_tier,
        depositAmount: request.deposit_amount_cents / 100,
        status: request.status,
        projectSummary: request.project_summary,
        projectTimeline: request.project_timeline,
        deliverables: request.deliverables,
        createdAt: request.created_at,
        references: (uploadsByRequest.get(request.id) || []).map((upload) => ({
          id: upload.id,
          url: upload.url,
          originalName: upload.original_name,
        })),
      })),
    })
  } catch (error) {
    if (isServiceRequestsSchemaMissing(error)) {
      return c.json({
        success: false,
        error: 'Creative deposits are not initialized in this environment.',
        code: 'SERVICE_REQUESTS_SCHEMA_MISSING',
      }, 503)
    }

    console.error('Get admin creative deposits error:', error)
    return c.json({ success: false, error: 'Failed to fetch creative deposits.' }, 500)
  }
})

export default serviceRequestRoutes
