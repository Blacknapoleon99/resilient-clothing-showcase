import { Hono } from 'hono'
import { Resend } from 'resend'

type Bindings = {
  DB: D1Database
  RESEND_API_KEY: string
}

export const contactRoutes = new Hono<{ Bindings: Bindings }>()

contactRoutes.post('/', async (c) => {
  try {
    const body = await c.req.json()
    const email = String(body.email || '').trim()
    const subject = String(body.subject || 'Contact Request').trim()
    const message = String(body.message || '').trim()

    if (!email || !email.includes('@') || message.length < 5) {
      return c.json({ success: false, error: 'Invalid input' }, 400)
    }

    let toEmail = 'support@example.com'
    try {
      const row = await c.env.DB.prepare(
        'SELECT value FROM site_content WHERE key = ?'
      ).bind('footer_links').first() as any
      if (row && row.value) {
        const parsed = JSON.parse(row.value)
        if (parsed?.emailAddress) toEmail = String(parsed.emailAddress)
      }
    } catch { }

    const resend = new Resend(c.env.RESEND_API_KEY)
    await resend.emails.send({
      from: 'RESILIENT <noreply@example.com>',
      to: toEmail,
      replyTo: email,
      subject: `[Contact] ${subject}`,
      html: `
        <div style="font-family: Arial, sans-serif; background-color:#000; color:#fff; padding:24px;">
          <h2 style="margin:0 0 12px 0">New Contact Request</h2>
          <p><strong>From:</strong> ${email}</p>
          <p><strong>Subject:</strong> ${subject}</p>
          <p style="white-space:pre-wrap; line-height:1.6">${message}</p>
        </div>
      `,
    })

    return c.json({ success: true, message: 'Contact request sent' })
  } catch (error) {
    console.error('Contact send error:', error)
    return c.json({ success: false, error: 'Failed to send contact request' }, 500)
  }
})

