import { Hono } from 'hono'
import { Resend } from 'resend'

type Bindings = {
    DB: D1Database
    RESEND_API_KEY: string
}

export const abandonedCartRoutes = new Hono<{ Bindings: Bindings }>()

// POST /abandoned-cart/save - Save cart with email (called when guest adds to cart)
abandonedCartRoutes.post('/save', async (c) => {
    try {
        const { email, cartData } = await c.req.json()

        if (!email || !cartData || !Array.isArray(cartData) || cartData.length === 0) {
            return c.json({ success: false, error: 'Email and cart data required' }, 400)
        }

        // Check if cart already exists for this email
        const existing = await c.env.DB.prepare(
            'SELECT id FROM abandoned_carts WHERE email = ? AND converted_at IS NULL'
        ).bind(email).first() as any

        if (existing) {
            // Update existing cart
            await c.env.DB.prepare(
                `UPDATE abandoned_carts SET cart_data = ?, created_at = datetime('now'), reminder_sent_at = NULL WHERE id = ?`
            ).bind(JSON.stringify(cartData), existing.id).run()
        } else {
            // Create new cart
            const id = crypto.randomUUID()
            await c.env.DB.prepare(
                `INSERT INTO abandoned_carts (id, email, cart_data) VALUES (?, ?, ?)`
            ).bind(id, email, JSON.stringify(cartData)).run()
        }

        return c.json({ success: true, message: 'Cart saved' })
    } catch (error) {
        console.error('Save abandoned cart error:', error)
        return c.json({ success: false, error: 'Failed to save cart' }, 500)
    }
})

// POST /abandoned-cart/convert - Mark cart as converted (called after successful checkout)
abandonedCartRoutes.post('/convert', async (c) => {
    try {
        const { email } = await c.req.json()

        if (!email) {
            return c.json({ success: false, error: 'Email required' }, 400)
        }

        await c.env.DB.prepare(
            `UPDATE abandoned_carts SET converted_at = datetime('now') WHERE email = ? AND converted_at IS NULL`
        ).bind(email).run()

        return c.json({ success: true })
    } catch (error) {
        console.error('Convert cart error:', error)
        return c.json({ success: false, error: 'Failed to convert cart' }, 500)
    }
})

// This function is called by the Cloudflare Cron trigger
export async function processAbandonedCarts(env: Bindings) {
    try {
        const resend = new Resend(env.RESEND_API_KEY)

        // Find carts older than 24 hours that haven't been reminded or converted
        const { results } = await env.DB.prepare(`
            SELECT * FROM abandoned_carts 
            WHERE reminder_sent_at IS NULL 
            AND converted_at IS NULL 
            AND datetime(created_at) < datetime('now', '-24 hours')
            LIMIT 10
        `).all() as any

        console.log(`Processing ${results?.length || 0} abandoned carts`)

        for (const cart of results || []) {
            try {
                const items = JSON.parse(cart.cart_data)

                // Generate product list HTML
                const itemsHtml = items.map((item: any) => `
                    <div style="display: flex; gap: 15px; margin-bottom: 15px; padding-bottom: 15px; border-bottom: 1px solid #333;">
                        ${item.image ? `<img src="${item.image}" alt="${item.name}" style="width: 60px; height: 60px; object-fit: cover;">` : ''}
                        <div>
                            <div style="font-weight: bold;">${item.name}</div>
                            <div style="color: #888; font-size: 14px;">
                                ${item.size ? `Size: ${item.size}` : ''} 
                                ${item.color ? `Color: ${item.color}` : ''}
                            </div>
                            <div style="font-weight: bold;">$${item.price}</div>
                        </div>
                    </div>
                `).join('')

                const totalValue = items.reduce((sum: number, item: any) => sum + (item.price * (item.quantity || 1)), 0)

                await resend.emails.send({
                    from: 'RESILIENT <noreply@example.com>',
                    replyTo: 'noreply@example.com',
                    to: cart.email,
                    subject: 'You left something behind 👀',
                    html: `
                        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #000; color: #fff; padding: 40px 20px;">
                            <div style="text-align: center; margin-bottom: 32px;">
                                <img src="https://example.com/main-logo.png" alt="RESILIENT" style="height: 60px;">
                            </div>
                            
                            <h1 style="font-size: 28px; margin-bottom: 16px; text-align: center;">Still thinking it over?</h1>
                            <p style="color: #a1a1aa; text-align: center; margin-bottom: 32px;">
                                We noticed you left some items in your cart. Don't worry, we saved them for you.
                            </p>

                            <div style="background: #111; padding: 20px; border: 1px solid #333; margin-bottom: 32px;">
                                <h3 style="margin-top: 0; margin-bottom: 20px; color: #fff;">Your Cart</h3>
                                ${itemsHtml}
                                <div style="display: flex; justify-content: space-between; font-size: 18px; font-weight: bold; padding-top: 15px; border-top: 1px solid #333;">
                                    <span>Total:</span>
                                    <span>$${totalValue.toFixed(2)}</span>
                                </div>
                            </div>

                            <div style="text-align: center;">
                                <a href="https://example.com" style="display: inline-block; background: #fff; color: #000; padding: 16px 48px; text-decoration: none; font-weight: bold; font-size: 14px; letter-spacing: 1px;">
                                    COMPLETE YOUR ORDER
                                </a>
                            </div>

                            <div style="text-align: center; margin-top: 40px; padding-top: 32px; border-top: 1px solid #27272a;">
                                <p style="color: #71717a; font-size: 14px;">
                                    You're receiving this because you added items to your cart at RESILIENT.
                                </p>
                                <p style="color: #52525b; font-size: 12px;">
                                    © 2025 RESILIENT. All rights reserved.
                                </p>
                            </div>
                        </div>
                    `
                })

                // Mark as reminded
                await env.DB.prepare(
                    `UPDATE abandoned_carts SET reminder_sent_at = datetime('now') WHERE id = ?`
                ).bind(cart.id).run()

                console.log(`Sent abandoned cart email to ${cart.email}`)
            } catch (emailError) {
                console.error(`Failed to send email to ${cart.email}:`, emailError)
            }
        }

        return { processed: results?.length || 0 }
    } catch (error) {
        console.error('Process abandoned carts error:', error)
        return { error: String(error) }
    }
}

export default abandonedCartRoutes
