import { Hono } from 'hono'
import { z } from 'zod'
import { generateId } from '../utils/auth'
import type { AppEnv } from '../types/app'

export const stockNotificationRoutes = new Hono<AppEnv>()

// Validation schema
const subscribeSchema = z.object({
    email: z.string().email(),
    productId: z.string().min(1),
    variantId: z.string().min(1).optional(),
})

async function subscribeToStockNotifications(c: any) {
    try {
        const body = await c.req.json()
        const validated = subscribeSchema.parse(body)

        const email = validated.email.toLowerCase().trim()

        // Check if already subscribed for this variant
        const existing = await c.env.DB.prepare(
            `SELECT id FROM stock_notifications 
             WHERE email = ? AND product_id = ? AND (variant_id = ? OR (variant_id IS NULL AND ? IS NULL)) AND notified = 0`
        ).bind(email, validated.productId, validated.variantId || null, validated.variantId || null).first()

        if (existing) {
            return c.json({
                success: true,
                message: "You're already on the list! We'll notify you when it's back.",
                alreadySubscribed: true,
            })
        }

        // Create new subscription
        const notificationId = generateId('sn')
        await c.env.DB.prepare(
            `INSERT INTO stock_notifications (id, email, product_id, variant_id, notified)
             VALUES (?, ?, ?, ?, 0)`
        ).bind(
            notificationId,
            email,
            validated.productId,
            validated.variantId || null
        ).run()

        return c.json({
            success: true,
            message: "You're on the list! We'll email you when it's back in stock.",
        }, 201)
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            return c.json({
                success: false,
                error: 'Please enter a valid email address'
            }, 400)
        }
        console.error('Stock notification subscribe error:', error)
        return c.json({ success: false, error: 'Failed to subscribe' }, 500)
    }
}

// POST /stock-notifications/subscribe - Subscribe to back-in-stock notifications (public)
stockNotificationRoutes.post('/subscribe', subscribeToStockNotifications)

// Backward-compatible aliases
stockNotificationRoutes.post('/stock-subscribe', subscribeToStockNotifications)

// Helper function to send back-in-stock notifications
// This is exported so it can be called from the variant update logic
export async function sendBackInStockNotifications(
    db: D1Database,
    resendKey: string,
    productId: string,
    variantId: string | null,
    productName: string,
    productUrl: string
) {
    if (!resendKey) {
        console.warn('Resend API key not configured, skipping stock notifications')
        return { sent: 0, failed: 0 }
    }

    // Get all pending notifications
    // If variantId is provided, check for that variant
    // If variantId is null, check for product level (variant_id IS NULL)
    let query = ''
    let params: any[] = []

    if (variantId) {
        query = `SELECT id, email FROM stock_notifications WHERE product_id = ? AND variant_id = ? AND notified = 0`
        params = [productId, variantId]
    } else {
        query = `SELECT id, email FROM stock_notifications WHERE product_id = ? AND variant_id IS NULL AND notified = 0`
        params = [productId]
    }

    const { results: subscribers } = await db.prepare(query).bind(...params).all() as any

    if (!subscribers || subscribers.length === 0) {
        return { sent: 0, failed: 0 }
    }

    const { Resend } = await import('resend')
    const resend = new Resend(resendKey)

    let successCount = 0
    let failCount = 0

    for (const sub of subscribers) {
        try {
            await resend.emails.send({
                from: 'RESILIENT <noreply@example.com>',
                replyTo: 'noreply@example.com',
                to: sub.email,
                subject: `${productName} is back in stock!`,
                html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body style="margin: 0; padding: 0; background-color: #ffffff; color: #000000; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
    <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
        <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="font-size: 24px; font-weight: 900; letter-spacing: 2px;">RESILIENT</h1>
        </div>
        
        <div style="text-align: center; padding: 40px 20px; background-color: #f9fafb; margin-bottom: 24px;">
            <h2 style="font-size: 20px; font-weight: 700; margin: 0 0 16px 0;">Good News!</h2>
            <p style="font-size: 16px; color: #374151; margin: 0 0 24px 0;">
                <strong>${productName}</strong> is back in stock.
            </p>
            <a href="${productUrl}" style="display: inline-block; background-color: #000000; color: #ffffff; padding: 14px 32px; text-decoration: none; font-weight: 600; font-size: 14px; letter-spacing: 1px;">
                SHOP NOW
            </a>
        </div>
        
        <div style="text-align: center; padding-top: 24px; border-top: 1px solid #e5e7eb;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                You received this because you requested a notification for this item.
            </p>
        </div>
    </div>
</body>
</html>
                `,
            })
            successCount++

            // Mark as notified
            await db.prepare(
                'UPDATE stock_notifications SET notified = 1 WHERE id = ?'
            ).bind(sub.id).run()
        } catch (err) {
            console.error(`Failed to send stock notification to ${sub.email}:`, err)
            failCount++
        }
    }

    return { sent: successCount, failed: failCount }
}

export default stockNotificationRoutes
