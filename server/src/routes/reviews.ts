import { Hono } from 'hono'
import { authenticate, requireManager } from '../middleware/auth'
import { generateId } from '../utils/auth'
import type { AppEnv } from '../types/app'
import { getRequestMeta, logAudit } from '../utils/audit'
import { orderContainsProduct } from '../utils/orders'

const MAX_REVIEW_COMMENT_LENGTH = 1000
const REVIEW_ELIGIBLE_STATUSES = ['paid', 'processing', 'shipped', 'delivered']

export const reviewRoutes = new Hono<AppEnv>()

async function getReviewEligibility(db: D1Database, email: string, productId: string) {
  const { results } = await db.prepare(`
    SELECT id, items
    FROM orders
    WHERE customer_email = ?
      AND status IN (${REVIEW_ELIGIBLE_STATUSES.map(() => '?').join(',')})
    ORDER BY created_at DESC
    LIMIT 100
  `).bind(email, ...REVIEW_ELIGIBLE_STATUSES).all()

  const qualifyingOrder = (results || []).find((order: any) => orderContainsProduct(order.items, productId))
  if (!qualifyingOrder) {
    return {
      canReview: false,
      reason: 'Only customers with a verified purchase can review this product.',
    }
  }

  return {
    canReview: true,
    reason: null,
  }
}

// GET /reviews/:productId/eligibility - Check if a customer can review a product
reviewRoutes.get('/:productId/eligibility', authenticate, async (c) => {
  try {
    const user = c.get('user')
    const productId = c.req.param('productId')
    const eligibility = await getReviewEligibility(c.env.DB, user.email, productId)
    return c.json({ success: true, data: eligibility })
  } catch (error) {
    console.error('Get review eligibility error:', error)
    return c.json({ success: false, error: 'Failed to check review eligibility' }, 500)
  }
})

// GET /reviews/:productId - Get reviews for a product (public)
reviewRoutes.get('/:productId', async (c) => {
  try {
    const productId = c.req.param('productId')

    const { results } = await c.env.DB.prepare(`
      SELECT r.id, r.rating, r.comment, r.created_at, u.first_name, u.last_name
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.product_id = ? AND r.approved = 1
      ORDER BY r.created_at DESC
      LIMIT 50
    `).bind(productId).all()

    const avgResult = await c.env.DB.prepare(`
      SELECT AVG(rating) as avg, COUNT(*) as count
      FROM reviews
      WHERE product_id = ? AND approved = 1
    `).bind(productId).first() as any

    return c.json({
      success: true,
      data: {
        reviews: (results || []).map((review: any) => ({
          id: review.id,
          rating: review.rating,
          comment: review.comment,
          authorName: `${review.first_name || 'Anonymous'} ${(review.last_name || '').charAt(0) || ''}`.trim(),
          createdAt: review.created_at,
          verifiedPurchase: true,
        })),
        averageRating: avgResult?.avg ? parseFloat(avgResult.avg).toFixed(1) : null,
        totalReviews: avgResult?.count || 0,
      },
    })
  } catch (error) {
    console.error('Get reviews error:', error)
    return c.json({ success: false, error: 'Failed to fetch reviews' }, 500)
  }
})

// POST /reviews/:productId - Submit a verified-purchase review
reviewRoutes.post('/:productId', authenticate, async (c) => {
  try {
    const user = c.get('user')
    const productId = c.req.param('productId')
    const body = await c.req.json()
    const rating = Number(body.rating)
    const comment = typeof body.comment === 'string' ? body.comment.trim() : ''

    if (!rating || rating < 1 || rating > 5) {
      return c.json({ success: false, error: 'Rating must be between 1 and 5' }, 400)
    }
    if (comment.length > MAX_REVIEW_COMMENT_LENGTH) {
      return c.json({ success: false, error: 'Review comment is too long' }, 400)
    }

    const eligibility = await getReviewEligibility(c.env.DB, user.email, productId)
    if (!eligibility.canReview) {
      return c.json({ success: false, error: eligibility.reason }, 403)
    }

    const existing = await c.env.DB.prepare(
      'SELECT id FROM reviews WHERE user_id = ? AND product_id = ?'
    ).bind(user.userId, productId).first()

    if (existing) {
      return c.json({ success: false, error: 'You have already reviewed this product' }, 400)
    }

    const reviewId = generateId('review')
    await c.env.DB.prepare(`
      INSERT INTO reviews (id, product_id, user_id, rating, comment, approved)
      VALUES (?, ?, ?, ?, ?, 0)
    `).bind(reviewId, productId, user.userId, rating, comment).run()

    return c.json({
      success: true,
      message: 'Review submitted. It will appear after approval.',
    })
  } catch (error) {
    console.error('Submit review error:', error)
    return c.json({ success: false, error: 'Failed to submit review' }, 500)
  }
})

// GET /reviews/admin/pending - Get pending reviews (admin)
reviewRoutes.get('/admin/pending', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const { results } = await c.env.DB.prepare(`
      SELECT r.id, r.product_id, r.rating, r.comment, r.created_at,
             u.email, u.first_name, u.last_name, p.name as product_name
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      JOIN products p ON r.product_id = p.id
      WHERE r.approved = 0
      ORDER BY r.created_at DESC
    `).all()

    return c.json({
      success: true,
      data: (results || []).map((review: any) => ({
        id: review.id,
        productId: review.product_id,
        productName: review.product_name,
        rating: review.rating,
        comment: review.comment,
        authorEmail: review.email,
        authorName: `${review.first_name || ''} ${review.last_name || ''}`.trim(),
        createdAt: review.created_at,
      })),
    })
  } catch (error) {
    console.error('Get pending reviews error:', error)
    return c.json({ success: false, error: 'Failed to fetch pending reviews' }, 500)
  }
})

// PUT /reviews/admin/:id/approve - Approve a review (admin)
reviewRoutes.put('/admin/:id/approve', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const reviewId = c.req.param('id')
    await c.env.DB.prepare(
      "UPDATE reviews SET approved = 1, updated_at = datetime('now') WHERE id = ?"
    ).bind(reviewId).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'review.approve',
      targetType: 'review',
      targetId: reviewId,
      details: { approved: true },
      ...getRequestMeta(c),
    })

    return c.json({ success: true, message: 'Review approved' })
  } catch (error) {
    console.error('Approve review error:', error)
    return c.json({ success: false, error: 'Failed to approve review' }, 500)
  }
})

// DELETE /reviews/admin/:id - Delete a review (admin)
reviewRoutes.delete('/admin/:id', ...requireManager, async (c) => {
  try {
    const user = c.get('user')

    const reviewId = c.req.param('id')
    await c.env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(reviewId).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'review.delete',
      targetType: 'review',
      targetId: reviewId,
      details: { deleted: true },
      ...getRequestMeta(c),
    })

    return c.json({ success: true, message: 'Review deleted' })
  } catch (error) {
    console.error('Delete review error:', error)
    return c.json({ success: false, error: 'Failed to delete review' }, 500)
  }
})

export default reviewRoutes
