import { Hono } from 'hono'
import { authenticate } from '../middleware/auth'
import { generateId } from '../utils/auth'

type Bindings = {
    DB: D1Database
    JWT_SECRET: string
}

export const wishlistRoutes = new Hono<{ Bindings: Bindings }>()

// GET /wishlist - Get user's wishlist (authenticated)
wishlistRoutes.get('/', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: false, error: 'Not authenticated' }, 401)
        }

        const { results } = await c.env.DB.prepare(`
            SELECT w.id, w.product_id, w.created_at,
                   p.name, p.price, p.images, p.in_stock
            FROM wishlists w
            JOIN products p ON w.product_id = p.id
            WHERE w.user_id = ? AND p.deleted_at IS NULL
            ORDER BY w.created_at DESC
        `).bind(user.userId).all()

        return c.json({
            success: true,
            data: results.map((w: any) => ({
                id: w.id,
                productId: w.product_id,
                name: w.name,
                price: w.price,
                images: JSON.parse(w.images || '[]'),
                inStock: w.in_stock,
                addedAt: w.created_at,
            })),
        })
    } catch (error) {
        console.error('Get wishlist error:', error)
        return c.json({ success: false, error: 'Failed to fetch wishlist' }, 500)
    }
})

// POST /wishlist/:productId - Add to wishlist (authenticated)
wishlistRoutes.post('/:productId', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: false, error: 'Not authenticated' }, 401)
        }

        const productId = c.req.param('productId')

        // Check if already in wishlist
        const existing = await c.env.DB.prepare(
            'SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?'
        ).bind(user.userId, productId).first()

        if (existing) {
            return c.json({ success: false, error: 'Already in wishlist' }, 400)
        }

        // Add to wishlist
        const wishlistId = generateId('wish')
        await c.env.DB.prepare(
            'INSERT INTO wishlists (id, user_id, product_id) VALUES (?, ?, ?)'
        ).bind(wishlistId, user.userId, productId).run()

        return c.json({ success: true, message: 'Added to wishlist' })
    } catch (error) {
        console.error('Add to wishlist error:', error)
        return c.json({ success: false, error: 'Failed to add to wishlist' }, 500)
    }
})

// DELETE /wishlist/:productId - Remove from wishlist (authenticated)
wishlistRoutes.delete('/:productId', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: false, error: 'Not authenticated' }, 401)
        }

        const productId = c.req.param('productId')

        await c.env.DB.prepare(
            'DELETE FROM wishlists WHERE user_id = ? AND product_id = ?'
        ).bind(user.userId, productId).run()

        return c.json({ success: true, message: 'Removed from wishlist' })
    } catch (error) {
        console.error('Remove from wishlist error:', error)
        return c.json({ success: false, error: 'Failed to remove from wishlist' }, 500)
    }
})

// GET /wishlist/check/:productId - Check if product is in wishlist (authenticated)
wishlistRoutes.get('/check/:productId', authenticate, async (c) => {
    try {
        const user = (c as any).get('user')
        if (!user) {
            return c.json({ success: true, inWishlist: false })
        }

        const productId = c.req.param('productId')
        const existing = await c.env.DB.prepare(
            'SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?'
        ).bind(user.userId, productId).first()

        return c.json({ success: true, inWishlist: !!existing })
    } catch (error) {
        return c.json({ success: true, inWishlist: false })
    }
})

export default wishlistRoutes
