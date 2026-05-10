import { Hono } from 'hono'
import { authenticate, requireRole } from '../middleware/auth'
import { generateId } from '../utils/auth'
import { z } from 'zod'
import type { AppEnv } from '../types/app'
import { generateNewsletterUnsubscribeToken, verifyNewsletterUnsubscribeToken } from '../utils/newsletter'
import { getRequestMeta, logAudit } from '../utils/audit'
import { renderBrandedEmail, renderEmailButton, renderPlainTextEmail } from '../utils/emailTemplates'
import { escapeHtml } from '../utils/text'

const BRAND_URL = 'https://example.com'
const NEWSLETTER_LOGO_URL = `${BRAND_URL}/email-word-logo.png`
const PRODUCT_IMAGE_FALLBACK_URL = `${BRAND_URL}/logo-icon.png`
const MAX_TEST_RECIPIENTS = 5

const subscribeSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(50).optional(),
  source: z.string().max(50).optional(),
})

type NewsletterSendPayload = {
  subject?: string
  htmlContent?: string
  introHeading?: string
  introDescription?: string
  productIds?: string[]
  ctaText?: string
  ctaLink?: string
  videoUrl?: string
  videoThumbnail?: string
  videoTitle?: string
  recipientMode?: 'newsletter' | 'waitlist' | 'all' | 'selected'
  recipientEmails?: string[]
  testRecipientEmails?: string[]
}

export const newsletterRoutes = new Hono<AppEnv>()

function buildUnsubscribeUrl(frontendUrl: string, token: string) {
  return `${frontendUrl.replace(/\/$/, '')}/unsubscribe?token=${encodeURIComponent(token)}`
}

async function buildUnsubscribeFooter(frontendUrl: string, email: string, secret: string) {
  const token = await generateNewsletterUnsubscribeToken(email, secret)
  return buildUnsubscribeUrl(frontendUrl, token)
}

async function unsubscribeByToken(db: D1Database, token: string, secret: string) {
  const email = await verifyNewsletterUnsubscribeToken(token, secret)
  await db.prepare(
    "UPDATE newsletter_subscribers SET status = 'unsubscribed' WHERE email = ?"
  ).bind(email).run()
  return email
}

// POST /newsletter/subscribe - Subscribe to newsletter (public)
newsletterRoutes.post('/subscribe', async (c) => {
  try {
    const body = await c.req.json()
    const validated = subscribeSchema.parse(body)
    const email = validated.email.toLowerCase().trim()

    const existing = await c.env.DB.prepare(
      'SELECT id, status FROM newsletter_subscribers WHERE email = ?'
    ).bind(email).first() as any

    if (existing) {
      if (existing.status === 'active') {
        return c.json({ success: true, message: 'You are already subscribed!', alreadySubscribed: true })
      }

      await c.env.DB.prepare(
        "UPDATE newsletter_subscribers SET status = 'active', subscribed_at = datetime('now') WHERE id = ?"
      ).bind(existing.id).run()

      return c.json({ success: true, message: 'Welcome back! You have been re-subscribed.' })
    }

    const subscriberId = generateId('sub')
    await c.env.DB.prepare(`
      INSERT INTO newsletter_subscribers (id, email, first_name, source)
      VALUES (?, ?, ?, ?)
    `).bind(
      subscriberId,
      email,
      validated.firstName || null,
      validated.source || 'website',
    ).run()

    const resend = new (await import('resend')).Resend(c.env.RESEND_API_KEY)
    const unsubscribeUrl = await buildUnsubscribeFooter(c.env.FRONTEND_URL, email, c.env.JWT_SECRET)
    await resend.emails.send({
      from: 'RESILIENT <noreply@example.com>',
      replyTo: 'noreply@example.com',
      to: email,
      subject: 'Welcome to RESILIENT',
      html: renderBrandedEmail({
        title: 'Welcome To RESILIENT',
        eyebrow: 'You Are On The List',
        preheader: 'You will hear about drops, access codes, and launch updates first.',
        bodyHtml: `
          <p style="margin:0 0 16px 0;font-size:16px;line-height:1.8;color:#d4d4d8;">You are now on the launch list. We will send new drops, access-code updates, and behind-the-scenes releases here first.</p>
          <p style="margin:0;font-size:15px;line-height:1.7;color:#a1a1aa;">Keep an eye on your inbox before the next release window.</p>
        `,
        button: { label: 'Explore Collection', url: 'https://example.com' },
        footerHtml: `
          <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#8b8b92;">You are receiving this because you subscribed to RESILIENT updates.</p>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#5f6068;">Copyright 2026 RESILIENT. All rights reserved.<br><a href="${unsubscribeUrl}" style="color:#8b8b92;">Unsubscribe</a></p>
        `,
      }),
    })

    return c.json({ success: true, message: 'Successfully subscribed! Check your inbox.' }, 201)
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Please enter a valid email address' }, 400)
    }
    console.error('Newsletter subscribe error:', error)
    return c.json({ success: false, error: 'Failed to subscribe' }, 500)
  }
})

// POST /newsletter/unsubscribe - Unsubscribe by email or signed token
newsletterRoutes.post('/unsubscribe', async (c) => {
  try {
    const { email, token } = await c.req.json() as { email?: string; token?: string }

    let normalizedEmail: string | null = null
    if (token) {
      normalizedEmail = await unsubscribeByToken(c.env.DB, token, c.env.JWT_SECRET)
    } else if (email) {
      normalizedEmail = email.toLowerCase().trim()
      await c.env.DB.prepare(
        "UPDATE newsletter_subscribers SET status = 'unsubscribed' WHERE email = ?"
      ).bind(normalizedEmail).run()
    } else {
      return c.json({ success: false, error: 'Email or token required' }, 400)
    }

    return c.json({ success: true, message: 'You have been unsubscribed.', data: { email: normalizedEmail } })
  } catch (error) {
    console.error('Newsletter unsubscribe error:', error)
    return c.json({ success: false, error: 'Failed to unsubscribe' }, 500)
  }
})

// GET /newsletter/count - Get subscriber count (public)
newsletterRoutes.get('/count', async (c) => {
  try {
    const result = await c.env.DB.prepare(
      "SELECT COUNT(*) as count FROM newsletter_subscribers WHERE status = 'active'"
    ).first() as any

    return c.json({ success: true, data: { count: Number(result?.count || 0) } })
  } catch (error) {
    console.error('Newsletter count error:', error)
    return c.json({ success: false, error: 'Failed to get count' }, 500)
  }
})

// GET /newsletter/list - List all subscribers (admin)
newsletterRoutes.get('/list', authenticate, requireRole('manager', 'super_admin'), async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC'
    ).all()

    return c.json({ success: true, data: results || [] })
  } catch (error: any) {
    console.error('Newsletter list error:', error)
    return c.json({ success: false, error: 'Failed to fetch subscribers', details: error.message }, 500)
  }
})

// GET /newsletter/campaigns - List campaign history (admin)
newsletterRoutes.get('/campaigns', authenticate, requireRole('manager', 'super_admin'), async (c) => {
  try {
    const { results } = await c.env.DB.prepare(`
      SELECT * FROM newsletter_campaigns
      ORDER BY created_at DESC
      LIMIT 20
    `).all()

    return c.json({ success: true, data: results || [] })
  } catch (error) {
    console.error('Newsletter campaigns error:', error)
    return c.json({ success: false, error: 'Failed to fetch campaign history' }, 500)
  }
})

function normalizeNewsletterImageUrl(value: unknown) {
  if (typeof value !== 'string') return null
  const url = value.trim()
  if (!url) return null
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  if (url.startsWith('//')) return `https:${url}`
  if (url.startsWith('/')) return `${BRAND_URL}${url}`
  return url
}

function getStoredProductImage(images: unknown) {
  if (Array.isArray(images)) {
    return images.map(normalizeNewsletterImageUrl).find(Boolean) || null
  }

  if (typeof images !== 'string') return null
  const rawImages = images.trim()
  if (!rawImages) return null

  try {
    const parsedImages = JSON.parse(rawImages)
    if (Array.isArray(parsedImages)) {
      return parsedImages.map(normalizeNewsletterImageUrl).find(Boolean) || null
    }
  } catch {
    return normalizeNewsletterImageUrl(rawImages)
  }

  return null
}

function getNewsletterProductImage(product: any) {
  return normalizeNewsletterImageUrl(product.front_image_url)
    || getStoredProductImage(product.images)
    || PRODUCT_IMAGE_FALLBACK_URL
}

async function buildNewsletterBody(c: any, payload: NewsletterSendPayload) {
  const {
    htmlContent,
    introHeading,
    introDescription,
    productIds,
    ctaText,
    ctaLink,
    videoUrl,
    videoThumbnail,
    videoTitle,
  } = payload

  if (productIds && Array.isArray(productIds) && productIds.length > 0) {
    const placeholders = productIds.map(() => '?').join(',')
    const { results: products } = await c.env.DB.prepare(`
      SELECT p.id, p.name, p.price, p.images, p.front_image_id, m.url as front_image_url
      FROM products p
      LEFT JOIN media_library m ON p.front_image_id = m.id
      WHERE p.id IN (${placeholders}) AND p.deleted_at IS NULL
    `).bind(...productIds).all() as any

    let emailBodyContent = `
      <h2 style="font-size:24px;font-weight:900;margin-bottom:16px;text-align:center;letter-spacing:2px;color:#fff;">
        ${escapeHtml(introHeading || 'NEW ARRIVALS')}
      </h2>
      <p style="color:#a1a1aa;line-height:1.6;text-align:center;margin-bottom:32px;font-size:16px;">
        ${escapeHtml(introDescription || 'Check out our latest collection.')}
      </p>
    `

    if (videoUrl) {
      const thumbnail = videoThumbnail || 'https://via.placeholder.com/600x338?text=Video'
      const title = videoTitle || 'Watch Exclusive Video'
      emailBodyContent += `
        <div style="margin-bottom:40px;text-align:center;">
          <a href="${escapeHtml(videoUrl)}" target="_blank" style="display:block;position:relative;text-decoration:none;">
            <img src="${escapeHtml(thumbnail)}" alt="${escapeHtml(title)}" style="width:100%;max-width:600px;height:auto;display:block;margin:0 auto;border:2px solid #333;">
          </a>
          <p style="color:#fff;font-weight:bold;margin-top:12px;font-size:16px;letter-spacing:1px;">${escapeHtml(title)}</p>
          <p style="color:#a1a1aa;font-size:13px;line-height:1.5;margin:6px 0 0 0;">Tap the image or button to watch in your browser.</p>
          <a href="${escapeHtml(videoUrl)}" target="_blank" style="display:inline-block;background:#fff;color:#000;padding:12px 32px;text-decoration:none;font-weight:bold;font-size:13px;letter-spacing:1.5px;margin-top:8px;">WATCH NOW</a>
        </div>
      `
    }

    if (products && products.length > 0) {
      emailBodyContent += '<table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:40px;"><tr>'
      products.forEach((product: any, index: number) => {
        const imageUrl = getNewsletterProductImage(product)
        const productUrl = `${BRAND_URL}/product/${product.id}`
        if (index > 0 && index % 2 === 0) {
          emailBodyContent += '</tr><tr>'
        }
        emailBodyContent += `
          <td width="50%" valign="top" style="padding:${index % 2 === 0 ? '0 10px 20px 0' : '0 0 20px 10px'};">
            <div style="background:#111;padding:15px;border:1px solid #333;text-align:center;">
              <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(product.name)}" style="width:100%;height:auto;margin-bottom:15px;display:block;">
              <h3 style="font-size:14px;margin:0 0 5px 0;color:#fff;letter-spacing:1px;text-transform:uppercase;">${escapeHtml(product.name)}</h3>
              <p style="color:#71717a;font-size:14px;margin:0 0 15px 0;">$${Number(product.price).toFixed(2)}</p>
              <a href="${escapeHtml(productUrl)}" style="display:block;background:#fff;color:#000;padding:10px;text-decoration:none;font-weight:bold;font-size:12px;letter-spacing:1px;">SHOP NOW</a>
            </div>
          </td>
        `
      })
      if (products.length % 2 !== 0) {
        emailBodyContent += '<td width="50%" valign="top"></td>'
      }
      emailBodyContent += '</tr></table>'
    }

    emailBodyContent += `
      <div style="text-align:center;">
        ${renderEmailButton({ label: ctaText || 'EXPLORE COLLECTION', url: ctaLink || 'https://example.com/collection', variant: 'outline' })}
      </div>
    `

    return emailBodyContent
  }

  if (htmlContent) {
    return htmlContent
  }

  throw new Error('Either productIds or htmlContent is required')
}

function validateTestRecipients(value: unknown) {
  const recipients = Array.isArray(value)
    ? [...new Set(value.map(normalizeEmail).filter(Boolean))]
    : []

  if (recipients.length === 0) {
    throw new Error('Add at least one test recipient')
  }

  if (recipients.length > MAX_TEST_RECIPIENTS) {
    throw new Error(`Test send is limited to ${MAX_TEST_RECIPIENTS} recipients`)
  }

  const invalid = recipients.filter((email) => !z.string().email().safeParse(email).success)
  if (invalid.length > 0) {
    throw new Error(`Invalid test recipient: ${invalid.join(', ')}`)
  }

  return recipients
}

function renderNewsletterPlainText(subject: string, payload: NewsletterSendPayload, unsubscribeUrl?: string, testMode = false) {
  const lines = [
    payload.introHeading || 'NEW ARRIVALS',
    payload.introDescription || 'Check out our latest collection.',
  ]

  if (payload.videoUrl) {
    lines.push(`${payload.videoTitle || 'Watch Exclusive Video'}: ${payload.videoUrl}`)
  }

  lines.push(`${payload.ctaText || 'Explore Collection'}: ${payload.ctaLink || `${BRAND_URL}/collection`}`)

  if (testMode) {
    lines.push('This is a test newsletter email only. No audience campaign was sent.')
  } else if (unsubscribeUrl) {
    lines.push(`Unsubscribe: ${unsubscribeUrl}`)
  }

  return renderPlainTextEmail(subject, lines)
}

function renderNewsletterEmail(options: {
  subject: string
  payload: NewsletterSendPayload
  bodyHtml: string
  unsubscribeUrl?: string
  testMode?: boolean
}) {
  const footerHtml = options.testMode
    ? `
      <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#8b8b92;">This is a RESILIENT admin test newsletter. No audience campaign was sent.</p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#5f6068;">Copyright 2026 RESILIENT. All rights reserved.</p>
    `
    : `
      <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#8b8b92;">You are receiving this because you subscribed to RESILIENT updates.</p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#5f6068;">Copyright 2026 RESILIENT. All rights reserved.<br><a href="${options.unsubscribeUrl || '#'}" style="color:#8b8b92;">Unsubscribe</a></p>
    `

  return {
    html: renderBrandedEmail({
      title: options.subject,
      eyebrow: 'RESILIENT Dispatch',
      preheader: options.payload.introDescription || 'New RESILIENT updates are inside.',
      bodyHtml: options.bodyHtml,
      footerHtml,
      logoUrl: NEWSLETTER_LOGO_URL,
      logoWidth: 276,
      logoMaxWidth: 276,
      titlePanelBackground: '#050505',
      titlePanelBorderColor: '#303034',
      titlePanelAccentColor: '#ffffff',
      containerMaxWidth: 768,
    }),
    text: renderNewsletterPlainText(options.subject, options.payload, options.unsubscribeUrl, options.testMode),
  }
}

function normalizeEmail(value: unknown) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

function dedupeRecipients(rows: Array<{ email?: string; first_name?: string | null; source?: string | null }>) {
  const byEmail = new Map<string, { email: string; first_name?: string | null; source?: string | null }>()
  for (const row of rows) {
    const email = normalizeEmail(row.email)
    if (!email || byEmail.has(email)) continue
    byEmail.set(email, { ...row, email })
  }
  return [...byEmail.values()]
}

// POST /newsletter/test-send - Send the current newsletter draft only to supplied test recipients (admin)
newsletterRoutes.post('/test-send', authenticate, requireRole('manager', 'super_admin'), async (c) => {
  try {
    const user = c.get('user')
    const payload = await c.req.json() as NewsletterSendPayload
    const subject = payload.subject?.trim()

    if (!subject) {
      return c.json({ success: false, error: 'Subject is required' }, 400)
    }

    let recipients: string[]
    try {
      recipients = validateTestRecipients(payload.testRecipientEmails)
    } catch (recipientError: any) {
      return c.json({ success: false, error: recipientError?.message || 'Invalid test recipients' }, 400)
    }

    let content: string
    try {
      content = await buildNewsletterBody(c, payload)
    } catch (contentError: any) {
      return c.json({ success: false, error: contentError?.message || 'Invalid newsletter content' }, 400)
    }

    const resend = new (await import('resend')).Resend(c.env.RESEND_API_KEY)
    const emailSubject = `[TEST] ${subject}`
    const renderedEmail = renderNewsletterEmail({
      subject: emailSubject,
      payload,
      bodyHtml: content,
      testMode: true,
    })
    const results: Array<{ email: string; status: 'sent' | 'failed'; providerMessageId?: string | null; error?: string }> = []

    for (const email of recipients) {
      try {
        const result = await resend.emails.send({
          from: 'RESILIENT <noreply@example.com>',
          replyTo: 'noreply@example.com',
          to: email,
          subject: emailSubject,
          html: renderedEmail.html,
          text: renderedEmail.text,
        })

        results.push({
          email,
          status: 'sent',
          providerMessageId: (result as any)?.data?.id || null,
        })
      } catch (err: any) {
        results.push({
          email,
          status: 'failed',
          error: err?.message || 'Unknown error',
        })
      }
    }

    const successCount = results.filter((result) => result.status === 'sent').length
    const failCount = results.length - successCount

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'newsletter.test_send',
      targetType: 'newsletter_campaign',
      details: {
        subject,
        recipientCount: recipients.length,
        recipients,
        sent: successCount,
        failed: failCount,
      },
      ...getRequestMeta(c),
    })

    return c.json({
      success: true,
      message: `Test newsletter sent to ${successCount} recipient${successCount === 1 ? '' : 's'}${failCount > 0 ? `, ${failCount} failed` : ''}.`,
      data: { sent: successCount, failed: failCount, results },
    })
  } catch (error) {
    console.error('Newsletter test send error:', error)
    return c.json({ success: false, error: 'Failed to send test newsletter' }, 500)
  }
})

async function getCampaignRecipients(c: any, payload: NewsletterSendPayload) {
  const mode = payload.recipientMode || 'newsletter'
  const selectedEmails = [...new Set((payload.recipientEmails || []).map(normalizeEmail).filter(Boolean))]

  if (mode === 'selected' && selectedEmails.length === 0) {
    throw new Error('Select at least one collected recipient')
  }

  if (mode === 'newsletter') {
    const { results } = await c.env.DB.prepare(
      "SELECT email, first_name, 'newsletter' as source FROM newsletter_subscribers WHERE status = 'active' ORDER BY subscribed_at DESC"
    ).all() as any
    return dedupeRecipients(results || [])
  }

  if (mode === 'waitlist') {
    const { results } = await c.env.DB.prepare(
      "SELECT email, NULL as first_name, 'waitlist' as source FROM waitlist WHERE active = 1 ORDER BY joined_at DESC"
    ).all() as any
    return dedupeRecipients(results || [])
  }

  if (mode === 'all') {
    const { results } = await c.env.DB.prepare(`
      SELECT email, first_name, 'newsletter' as source FROM newsletter_subscribers WHERE status = 'active'
      UNION
      SELECT email, NULL as first_name, 'waitlist' as source FROM waitlist WHERE active = 1
      ORDER BY email ASC
    `).all() as any
    return dedupeRecipients(results || [])
  }

  const placeholders = selectedEmails.map(() => '?').join(',')
  const { results } = await c.env.DB.prepare(`
    SELECT email, first_name, 'newsletter' as source FROM newsletter_subscribers
    WHERE status = 'active' AND lower(email) IN (${placeholders})
    UNION
    SELECT email, NULL as first_name, 'waitlist' as source FROM waitlist
    WHERE active = 1 AND lower(email) IN (${placeholders})
    ORDER BY email ASC
  `).bind(...selectedEmails, ...selectedEmails).all() as any

  const recipients = dedupeRecipients(results || [])
  const found = new Set(recipients.map((recipient) => recipient.email))
  const missing = selectedEmails.filter((email) => !found.has(email))
  if (missing.length > 0) {
    throw new Error(`Selected emails are not active newsletter/waitlist recipients: ${missing.join(', ')}`)
  }
  return recipients
}

// POST /newsletter/send - Send newsletter to all subscribers (admin)
newsletterRoutes.post('/send', authenticate, requireRole('manager', 'super_admin'), async (c) => {
  try {
    const user = c.get('user')
    const payload = await c.req.json() as NewsletterSendPayload
    const subject = payload.subject?.trim()

    if (!subject) {
      return c.json({ success: false, error: 'Subject is required' }, 400)
    }

    let subscribers: Array<{ email: string; first_name?: string | null; source?: string | null }>
    try {
      subscribers = await getCampaignRecipients(c, payload)
    } catch (recipientError: any) {
      return c.json({ success: false, error: recipientError?.message || 'Invalid newsletter recipients' }, 400)
    }

    if (subscribers.length === 0) {
      return c.json({ success: false, error: 'No active recipients for this target' }, 400)
    }

    const campaignId = generateId('campaign')
    await c.env.DB.prepare(`
      INSERT INTO newsletter_campaigns (id, subject, payload_json, initiated_by, status, created_at)
      VALUES (?, ?, ?, ?, 'sending', datetime('now'))
    `).bind(
      campaignId,
      subject,
      JSON.stringify(payload),
      user.userId,
    ).run()

    const content = await buildNewsletterBody(c, payload)
    const resend = new (await import('resend')).Resend(c.env.RESEND_API_KEY)

    let successCount = 0
    let failCount = 0

    for (const subscriber of subscribers) {
      const unsubscribeUrl = await buildUnsubscribeFooter(c.env.FRONTEND_URL, subscriber.email, c.env.JWT_SECRET)
      const renderedEmail = renderNewsletterEmail({
        subject,
        payload,
        bodyHtml: content,
        unsubscribeUrl,
      })

      try {
        const result = await resend.emails.send({
          from: 'RESILIENT <noreply@example.com>',
          replyTo: 'noreply@example.com',
          to: subscriber.email,
          subject,
          html: renderedEmail.html,
          text: renderedEmail.text,
        })

        await c.env.DB.prepare(`
          INSERT INTO newsletter_campaign_recipients (id, campaign_id, email, delivery_status, provider_message_id, created_at)
          VALUES (?, ?, ?, 'sent', ?, datetime('now'))
        `).bind(
          generateId('campaign-recipient'),
          campaignId,
          subscriber.email,
          (result as any)?.data?.id || null,
        ).run()
        successCount++
      } catch (err: any) {
        await c.env.DB.prepare(`
          INSERT INTO newsletter_campaign_recipients (id, campaign_id, email, delivery_status, error, created_at)
          VALUES (?, ?, ?, 'failed', ?, datetime('now'))
        `).bind(
          generateId('campaign-recipient'),
          campaignId,
          subscriber.email,
          err?.message || 'Unknown error',
        ).run()
        failCount++
      }
    }

    await c.env.DB.prepare(`
      UPDATE newsletter_campaigns
      SET sent_count = ?, failed_count = ?, status = 'completed'
      WHERE id = ?
    `).bind(successCount, failCount, campaignId).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'newsletter.send',
      targetType: 'newsletter_campaign',
      targetId: campaignId,
      details: {
        subject,
        recipientMode: payload.recipientMode || 'newsletter',
        selectedRecipientCount: payload.recipientEmails?.length || 0,
        recipientCount: subscribers.length,
        sent: successCount,
        failed: failCount,
      },
      ...getRequestMeta(c),
    })

    return c.json({
      success: true,
      message: `Newsletter sent! ${successCount} delivered, ${failCount} failed.`,
      data: { sent: successCount, failed: failCount, campaignId },
    })
  } catch (error) {
    console.error('Newsletter send error:', error)
    return c.json({ success: false, error: 'Failed to send newsletter' }, 500)
  }
})

export default newsletterRoutes
