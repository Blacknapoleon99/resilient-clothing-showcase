import { Hono } from 'hono'
import { z } from 'zod'
import { authenticate, requireRole } from '../middleware/auth'
import { renderBrandedEmail } from '../utils/emailTemplates'

type Bindings = {
    DB: D1Database
    RESEND_API_KEY: string
    JWT_SECRET: string
}

export const waitlistRoutes = new Hono<{ Bindings: Bindings }>()

const joinSchema = z.object({
    email: z.string().email(),
    source: z.enum(['website', 'product_page', 'checkout', 'password_gate', 'footer']).optional()
})

// POST /waitlist/join - Join the early access waitlist
waitlistRoutes.post('/join', async (c) => {
    try {
        const body = await c.req.json()
        const { email, source } = joinSchema.parse(body)

        // Generate ID
        const id = `waitlist_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

        // Check if already on waitlist
        const existing = await c.env.DB.prepare(
            'SELECT id FROM waitlist WHERE email = ?'
        ).bind(email).first()

        if (existing) {
            return c.json({
                success: true,
                message: 'You are already on the waitlist!',
                alreadyJoined: true
            })
        }

        // Add to waitlist
        await c.env.DB.prepare(
            'INSERT INTO waitlist (id, email, source) VALUES (?, ?, ?)'
        ).bind(id, email, source || 'website').run()

        // Also add to newsletter if not already subscribed
        const newsletterExists = await c.env.DB.prepare(
            'SELECT id FROM newsletter_subscribers WHERE email = ?'
        ).bind(email).first()

        if (!newsletterExists) {
            const newsletterId = `newsletter_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
            await c.env.DB.prepare(
                'INSERT INTO newsletter_subscribers (id, email, subscribed_at) VALUES (?, ?, datetime(\'now\'))'
            ).bind(newsletterId, email).run()
        }

        // Send welcome email via Resend
        try {
            await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${c.env.RESEND_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    from: 'Resilient Clothing <noreply@example.com>',
                    to: email,
                    subject: 'You are on the RESILIENT waitlist',
                    html: renderBrandedEmail({
                        title: 'You Are On The List',
                        eyebrow: 'Early Access',
                        preheader: 'You will hear about access codes, drops, and launch updates first.',
                        bodyHtml: `
              <p style="margin:0 0 16px 0;font-size:16px;line-height:1.8;color:#d4d4d8;">Thanks for joining early access. You will be first to know about product drops, access-code windows, and behind-the-scenes launch updates.</p>
              <p style="margin:0;font-size:15px;line-height:1.7;color:#a1a1aa;">You have also been added to the RESILIENT newsletter for release updates.</p>
            `,
                        button: { label: 'Open RESILIENT', url: 'https://example.com' },
                    })
                })
            })
        } catch (emailErr) {
            console.error('Failed to send welcome email:', emailErr)
            // Continue anyway
        }

        return c.json({
            success: true,
            message: 'Successfully joined the waitlist!',
            data: { email, addedToNewsletter: !newsletterExists }
        })
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            return c.json({ success: false, error: 'Invalid email address' }, 400)
        }
        console.error('Waitlist join error:', error)
        return c.json({ success: false, error: 'Failed to join waitlist' }, 500)
    }
})

// GET /waitlist/admin - Admin: Get all waitlist entries
waitlistRoutes.get('/admin', authenticate, requireRole('manager', 'super_admin'), async (c: any) => {
    try {
        const { results } = await c.env.DB.prepare(
            'SELECT id, email, source, joined_at, notified, active FROM waitlist ORDER BY joined_at DESC'
        ).all()

        return c.json({
            success: true,
            data: results
        })
    } catch (error) {
        console.error('Failed to fetch waitlist:', error)
        return c.json({ success: false, error: 'Failed to fetch waitlist' }, 500)
    }
})

// DELETE /waitlist/admin/:email - Admin: Remove from waitlist
waitlistRoutes.delete('/admin/:email', authenticate, requireRole('manager', 'super_admin'), async (c: any) => {
    try {
        const email = c.req.param('email')

        await c.env.DB.prepare(
            'DELETE FROM waitlist WHERE email = ?'
        ).bind(email).run()

        return c.json({
            success: true,
            message: 'Removed from waitlist'
        })
    } catch (error) {
        console.error('Failed to remove from waitlist:', error)
        return c.json({ success: false, error: 'Failed to remove from waitlist' }, 500)
    }
})

// GET /waitlist/count - Public: Get waitlist count
waitlistRoutes.get('/count', async (c) => {
    try {
        const result = await c.env.DB.prepare(
            'SELECT COUNT(*) as count FROM waitlist WHERE active = 1'
        ).first() as any

        return c.json({
            success: true,
            data: { count: result?.count || 0 }
        })
    } catch (error) {
        console.error('Failed to get waitlist count:', error)
        return c.json({ success: false, error: 'Failed to get count' }, 500)
    }
})

export default waitlistRoutes
