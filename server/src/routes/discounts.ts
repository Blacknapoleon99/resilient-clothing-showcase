import { Hono } from 'hono'
import { z } from 'zod'
import { requireManager } from '../middleware/auth'
import { generateId } from '../utils/auth'
import {
    buildDiscountApplication,
    getDiscountApplicationError,
    type DiscountCartItem,
    validateDiscountConfig,
} from '../utils/discounts'
import {
    buildPromoBannerDiscountLine,
    buildPublicPromoBannerPayload,
    isPromoBannerDiscountCurrentlyValid,
    normalizePromoBannerSettings,
    PROMO_BANNER_CONTENT_KEY,
    serializePromoBannerSettings,
} from '../utils/promoBanner'

type Bindings = {
    DB: D1Database
    JWT_SECRET: string
}

export const discountRoutes = new Hono<{ Bindings: Bindings }>()

const discountCartItemSchema = z.object({
    id: z.string().trim().min(1),
    variantId: z.string().trim().min(1).optional(),
    quantity: z.number().int().min(1).max(30).default(1),
})

async function resolveDiscountCartItems(db: D1Database, rawItems: unknown): Promise<DiscountCartItem[]> {
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
        return []
    }

    const itemResult = z.array(discountCartItemSchema).max(30).safeParse(rawItems)
    if (!itemResult.success) {
        throw new Error('Cart items are invalid')
    }

    const groupedItems = new Map<string, { id: string; variantId?: string; quantity: number }>()
    for (const item of itemResult.data) {
        const key = item.variantId ? `${item.id}:${item.variantId}` : item.id
        const existing = groupedItems.get(key)
        if (existing) {
            existing.quantity += item.quantity
        } else {
            groupedItems.set(key, item)
        }
    }

    const resolvedItems: DiscountCartItem[] = []
    for (const item of groupedItems.values()) {
        const product = await db.prepare(`
            SELECT id, price, category
            FROM products
            WHERE id = ? AND deleted_at IS NULL
        `).bind(item.id).first() as { id: string; price: number; category: string | null } | null

        if (!product) {
            continue
        }

        resolvedItems.push({
            id: product.id,
            variantId: item.variantId,
            category: product.category,
            price: Number(product.price || 0),
            quantity: item.quantity,
        })
    }

    return resolvedItems
}

function parseRuleConfigForStorage(ruleConfig: unknown) {
    if (!ruleConfig || typeof ruleConfig !== 'object' || Array.isArray(ruleConfig)) {
        return null
    }

    return JSON.stringify(ruleConfig)
}

async function readPromoBannerSettings(db: D1Database) {
    const content = await db.prepare(`
        SELECT value FROM site_content WHERE key = ?
    `).bind(PROMO_BANNER_CONTENT_KEY).first() as { value?: string } | null

    return normalizePromoBannerSettings(content?.value)
}

async function readPromoBannerDiscounts(db: D1Database) {
    const { results } = await db.prepare(`
        SELECT id, code, type, amount, active, max_uses, used_count, expires_at, rule_config
        FROM discount_codes
        ORDER BY created_at DESC
    `).all()

    return (results || []) as any[]
}

async function savePromoBannerSettings(db: D1Database, value: string, userId?: string | null) {
    const existing = await db.prepare(`
        SELECT id FROM site_content WHERE key = ?
    `).bind(PROMO_BANNER_CONTENT_KEY).first() as { id: string } | null

    const now = new Date().toISOString()
    if (existing) {
        await db.prepare(`
            UPDATE site_content SET value = ?, type = ?, updated_by = ?, updated_at = ? WHERE key = ?
        `).bind(value, 'json', userId || null, now, PROMO_BANNER_CONTENT_KEY).run()
        return
    }

    await db.prepare(`
        INSERT INTO site_content (id, key, value, type, updated_by, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
    `).bind(generateId('content'), PROMO_BANNER_CONTENT_KEY, value, 'json', userId || null, now).run()
}

// GET /discounts/banner - Public promo banner settings and active selected codes
discountRoutes.get('/banner', async (c) => {
    try {
        c.header('Cache-Control', 'no-store')
        const settings = await readPromoBannerSettings(c.env.DB)
        if (!settings.enabled || settings.selectedDiscountIds.length === 0) {
            return c.json({ success: true, data: null })
        }

        const discounts = await readPromoBannerDiscounts(c.env.DB)
        const payload = buildPublicPromoBannerPayload(settings, discounts)

        return c.json({ success: true, data: payload })
    } catch (error) {
        console.error('Get promo banner error:', error)
        return c.json({ success: false, error: 'Failed to fetch promo banner' }, 500)
    }
})

// GET /discounts/admin/banner - Admin promo banner editor data
discountRoutes.get('/admin/banner', ...requireManager, async (c) => {
    try {
        const settings = await readPromoBannerSettings(c.env.DB)
        const discounts = await readPromoBannerDiscounts(c.env.DB)
        const options = discounts.map((discount) => {
            const line = buildPromoBannerDiscountLine(discount)
            const isCurrentlyValid = Boolean(line) && isPromoBannerDiscountCurrentlyValid(discount)

            return {
                id: discount.id,
                code: discount.code,
                type: discount.type,
                active: Number(discount.active || 0),
                isCurrentlyValid,
                description: line?.description || 'Unavailable',
                label: line?.label || `${discount.code} is not available for banner display`,
                expiresAt: discount.expires_at || null,
                maxUses: discount.max_uses || null,
                usedCount: discount.used_count || 0,
            }
        })

        return c.json({ success: true, data: { settings, discounts: options } })
    } catch (error) {
        console.error('Get promo banner admin error:', error)
        return c.json({ success: false, error: 'Failed to fetch promo banner settings' }, 500)
    }
})

// PUT /discounts/admin/banner - Save admin promo banner settings
discountRoutes.put('/admin/banner', ...requireManager, async (c) => {
    try {
        const body = await c.req.json()
        const settings = normalizePromoBannerSettings(body)
        const selectedIds = new Set(settings.selectedDiscountIds)

        if (selectedIds.size > 0) {
            const discounts = await readPromoBannerDiscounts(c.env.DB)
            const knownIds = new Set(discounts.map((discount) => discount.id))
            const hasUnknownId = Array.from(selectedIds).some((id) => !knownIds.has(id))
            if (hasUnknownId) {
                return c.json({ success: false, error: 'Selected discount code not found' }, 400)
            }
        }

        const user = c.get('user') as any
        await savePromoBannerSettings(c.env.DB, serializePromoBannerSettings(settings), user?.userId || null)

        return c.json({ success: true, data: settings })
    } catch (error) {
        console.error('Save promo banner error:', error)
        return c.json({ success: false, error: 'Failed to save promo banner settings' }, 500)
    }
})

// POST /discounts/validate - Validate a discount code (public)
discountRoutes.post('/validate', async (c) => {
    try {
        const body = await c.req.json()
        const { code, orderAmount, items } = body

        if (!code) {
            return c.json({ success: false, error: 'Discount code required' }, 400)
        }

        const discount = await c.env.DB.prepare(`
            SELECT * FROM discount_codes 
            WHERE UPPER(code) = UPPER(?) AND active = 1
        `).bind(code.trim()).first() as any

        if (!discount) {
            return c.json({ success: false, error: 'Invalid discount code' }, 400)
        }

        // Check expiration
        if (discount.expires_at && new Date(discount.expires_at) < new Date()) {
            return c.json({ success: false, error: 'Discount code has expired' }, 400)
        }

        // Check max uses
        if (discount.max_uses && discount.used_count >= discount.max_uses) {
            return c.json({ success: false, error: 'Discount code usage limit reached' }, 400)
        }

        // Check minimum order
        const cartItems = await resolveDiscountCartItems(c.env.DB, items)
        const calculatedOrderCents = cartItems.reduce((sum, item) => {
            const priceCents = Math.round(Number(item.price || 0) * 100)
            return sum + priceCents * item.quantity
        }, 0)
        const orderCents = calculatedOrderCents || Number(orderAmount || 0)
        if (discount.min_order_amount && orderCents < discount.min_order_amount) {
            return c.json({
                success: false,
                error: `Minimum order of $${(discount.min_order_amount / 100).toFixed(2)} required`
            }, 400)
        }

        const application = buildDiscountApplication({
            id: discount.id,
            code: discount.code,
            type: discount.type,
            amount: Number(discount.amount || 0),
            rule_config: discount.rule_config || null,
        }, orderCents, 0, cartItems)

        const applicationError = getDiscountApplicationError(application)
        if (applicationError) {
            return c.json({ success: false, error: applicationError }, 400)
        }

        return c.json({
            success: true,
            data: {
                code: application.code,
                type: application.type,
                amount: application.amount,
                appliesTo: application.appliesTo,
                discountAmount: application.discountAmount,
                shippingDiscountAmount: application.shippingDiscountAmount,
                description: application.description,
                eligibleQuantity: application.eligibleQuantity,
                discountedQuantity: application.discountedQuantity,
                requiredQuantity: application.requiredQuantity,
            },
        })
    } catch (error) {
        console.error('Validate discount error:', error)
        const message = error instanceof Error && error.message === 'Cart items are invalid'
            ? error.message
            : 'Failed to validate discount'
        return c.json({ success: false, error: message }, message === 'Cart items are invalid' ? 400 : 500)
    }
})

// GET /discounts/admin - List all discount codes (admin)
discountRoutes.get('/admin', ...requireManager, async (c) => {
    try {
        const { results } = await c.env.DB.prepare(`
            SELECT * FROM discount_codes ORDER BY created_at DESC
        `).all()

        return c.json({ success: true, data: results })
    } catch (error) {
        console.error('Get discounts error:', error)
        return c.json({ success: false, error: 'Failed to fetch discounts' }, 500)
    }
})

// POST /discounts/admin - Create discount code (admin)
discountRoutes.post('/admin', ...requireManager, async (c) => {
    try {
        const body = await c.req.json()
        const { code, type, amount, minOrderAmount, maxUses, expiresAt, ruleConfig } = body

        if (!code || !type) {
            return c.json({ success: false, error: 'Code and type required' }, 400)
        }

        if (type !== 'buy_x_get_y' && (amount === undefined || amount === null)) {
            return c.json({ success: false, error: 'Amount required' }, 400)
        }

        const normalizedAmount = type === 'buy_x_get_y'
            ? Number(ruleConfig?.getPercentOff ?? amount ?? 0)
            : Number(amount)
        const validationError = validateDiscountConfig(type, normalizedAmount, ruleConfig)
        if (validationError) {
            return c.json({ success: false, error: validationError }, 400)
        }

        const serializedRuleConfig = type === 'buy_x_get_y' ? parseRuleConfigForStorage(ruleConfig) : null
        const discountId = generateId('disc')
        await c.env.DB.prepare(`
            INSERT INTO discount_codes (id, code, type, amount, min_order_amount, max_uses, expires_at, rule_config)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
            discountId,
            code.toUpperCase().trim(),
            type,
            normalizedAmount,
            minOrderAmount || 0,
            maxUses || null,
            expiresAt || null,
            serializedRuleConfig
        ).run()

        return c.json({ success: true, message: 'Discount code created' })
    } catch (error: any) {
        if (error.message?.includes('UNIQUE')) {
            return c.json({ success: false, error: 'Discount code already exists' }, 400)
        }
        console.error('Create discount error:', error)
        return c.json({ success: false, error: 'Failed to create discount' }, 500)
    }
})

// DELETE /discounts/admin/:id - Delete discount code (admin)
discountRoutes.delete('/admin/:id', ...requireManager, async (c) => {
    try {
        const discountId = c.req.param('id')
        await c.env.DB.prepare('DELETE FROM discount_codes WHERE id = ?').bind(discountId).run()

        return c.json({ success: true, message: 'Discount code deleted' })
    } catch (error) {
        console.error('Delete discount error:', error)
        return c.json({ success: false, error: 'Failed to delete discount' }, 500)
    }
})

// PUT /discounts/admin/:id/toggle - Toggle discount active status (admin)
discountRoutes.put('/admin/:id/toggle', ...requireManager, async (c) => {
    try {
        const discountId = c.req.param('id')
        await c.env.DB.prepare(`
            UPDATE discount_codes SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END, updated_at = datetime('now')
            WHERE id = ?
        `).bind(discountId).run()

        return c.json({ success: true, message: 'Discount status toggled' })
    } catch (error) {
        console.error('Toggle discount error:', error)
        return c.json({ success: false, error: 'Failed to toggle discount' }, 500)
    }
})

export default discountRoutes
