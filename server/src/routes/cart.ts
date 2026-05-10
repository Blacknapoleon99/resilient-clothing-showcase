import { Hono } from 'hono'
import { authenticate } from '../middleware/auth'
import { generateId } from '../utils/auth'

type Bindings = {
    DB: D1Database
    JWT_SECRET: string
}

export const cartRoutes = new Hono<{ Bindings: Bindings }>()

// GET /cart - Get user's cart (authenticated)
cartRoutes.get('/', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: true, data: [] })
        }

        const { results } = await c.env.DB.prepare(`
            SELECT ci.id, ci.product_id, ci.variant_id, ci.quantity, ci.size, ci.color,
                   p.name, p.price, p.images
            FROM cart_items ci
            JOIN products p ON ci.product_id = p.id
            WHERE ci.user_id = ? AND p.deleted_at IS NULL
        `).bind(user.userId).all()

        return c.json({
            success: true,
            data: results.map((item: any) => ({
                id: item.id,
                productId: item.product_id,
                variantId: item.variant_id,
                quantity: item.quantity,
                size: item.size,
                color: item.color,
                name: item.name,
                price: item.price,
                images: JSON.parse(item.images || '[]'),
            })),
        })
    } catch (error) {
        console.error('Get cart error:', error)
        return c.json({ success: false, error: 'Failed to fetch cart' }, 500)
    }
})

// POST /cart - Add item to cart (authenticated)
cartRoutes.post('/', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: false, error: 'Not authenticated' }, 401)
        }

        const body = await c.req.json()
        const { productId, variantId, quantity = 1, size, color } = body

        if (!productId) {
            return c.json({ success: false, error: 'Product ID required' }, 400)
        }

        // Check if item already in cart (same product + variant + size + color)
        const existing = await c.env.DB.prepare(`
            SELECT id, quantity FROM cart_items 
            WHERE user_id = ? AND product_id = ? 
            AND (variant_id = ? OR (variant_id IS NULL AND ? IS NULL))
            AND (size = ? OR (size IS NULL AND ? IS NULL))
            AND (color = ? OR (color IS NULL AND ? IS NULL))
        `).bind(user.userId, productId, variantId, variantId, size, size, color, color).first() as any

        if (existing) {
            // Update quantity
            await c.env.DB.prepare(
                "UPDATE cart_items SET quantity = quantity + ?, updated_at = datetime('now') WHERE id = ?"
            ).bind(quantity, existing.id).run()
        } else {
            // Add new item
            const cartItemId = generateId('cart')
            await c.env.DB.prepare(`
                INSERT INTO cart_items (id, user_id, product_id, variant_id, quantity, size, color)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `).bind(cartItemId, user.userId, productId, variantId || null, quantity, size || null, color || null).run()
        }

        return c.json({ success: true, message: 'Added to cart' })
    } catch (error) {
        console.error('Add to cart error:', error)
        return c.json({ success: false, error: 'Failed to add to cart' }, 500)
    }
})

// PUT /cart/:id - Update cart item quantity (authenticated)
cartRoutes.put('/:id', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: false, error: 'Not authenticated' }, 401)
        }

        const cartItemId = c.req.param('id')
        const body = await c.req.json()
        const { quantity } = body

        if (quantity < 1) {
            // Delete if quantity is 0 or less
            await c.env.DB.prepare(
                'DELETE FROM cart_items WHERE id = ? AND user_id = ?'
            ).bind(cartItemId, user.userId).run()
        } else {
            await c.env.DB.prepare(
                "UPDATE cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?"
            ).bind(quantity, cartItemId, user.userId).run()
        }

        return c.json({ success: true, message: 'Cart updated' })
    } catch (error) {
        console.error('Update cart error:', error)
        return c.json({ success: false, error: 'Failed to update cart' }, 500)
    }
})

// DELETE /cart/:id - Remove item from cart (authenticated)
cartRoutes.delete('/:id', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: false, error: 'Not authenticated' }, 401)
        }

        const cartItemId = c.req.param('id')
        await c.env.DB.prepare(
            'DELETE FROM cart_items WHERE id = ? AND user_id = ?'
        ).bind(cartItemId, user.userId).run()

        return c.json({ success: true, message: 'Removed from cart' })
    } catch (error) {
        console.error('Remove from cart error:', error)
        return c.json({ success: false, error: 'Failed to remove from cart' }, 500)
    }
})

// DELETE /cart - Clear entire cart (authenticated)
cartRoutes.delete('/', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: false, error: 'Not authenticated' }, 401)
        }

        await c.env.DB.prepare(
            'DELETE FROM cart_items WHERE user_id = ?'
        ).bind(user.userId).run()

        return c.json({ success: true, message: 'Cart cleared' })
    } catch (error) {
        console.error('Clear cart error:', error)
        return c.json({ success: false, error: 'Failed to clear cart' }, 500)
    }
})

// POST /cart/merge - Merge guest cart on login (authenticated)
cartRoutes.post('/merge', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: false, error: 'Not authenticated' }, 401)
        }

        const body = await c.req.json()
        const { items } = body // Array of { productId, variantId, quantity, size, color }

        if (!items || !Array.isArray(items)) {
            return c.json({ success: false, error: 'Items array required' }, 400)
        }

        for (const item of items) {
            // Check if already exists
            const existing = await c.env.DB.prepare(`
                SELECT id, quantity FROM cart_items 
                WHERE user_id = ? AND product_id = ?
                AND (variant_id = ? OR (variant_id IS NULL AND ? IS NULL))
                AND (size = ? OR (size IS NULL AND ? IS NULL))
                AND (color = ? OR (color IS NULL AND ? IS NULL))
            `).bind(user.userId, item.productId, item.variantId, item.variantId, item.size, item.size, item.color, item.color).first() as any

            if (existing) {
                // Update quantity
                await c.env.DB.prepare(
                    "UPDATE cart_items SET quantity = quantity + ?, updated_at = datetime('now') WHERE id = ?"
                ).bind(item.quantity || 1, existing.id).run()
            } else {
                // Add new
                const cartItemId = generateId('cart')
                await c.env.DB.prepare(`
                    INSERT INTO cart_items (id, user_id, product_id, variant_id, quantity, size, color)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `).bind(cartItemId, user.userId, item.productId, item.variantId || null, item.quantity || 1, item.size || null, item.color || null).run()
            }
        }

        return c.json({ success: true, message: 'Cart merged' })
    } catch (error) {
        console.error('Merge cart error:', error)
        return c.json({ success: false, error: 'Failed to merge cart' }, 500)
    }
})

export default cartRoutes
