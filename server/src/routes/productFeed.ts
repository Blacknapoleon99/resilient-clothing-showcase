import { Hono } from 'hono'
import type { AppEnv } from '../types/app'
import { buildGoogleProductFeed } from '../utils/productFeed'

export const productFeedRoutes = new Hono<AppEnv>()

function parseJsonArray(value: unknown) {
  if (Array.isArray(value)) return value
  if (typeof value !== 'string' || !value.trim()) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function parseSeoSettings(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return {}
  try {
    return JSON.parse(value)
  } catch {
    return {}
  }
}

productFeedRoutes.get('/google-products.xml', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(`
      SELECT
        p.id,
        p.name,
        p.description,
        p.price,
        p.category,
        p.stock_quantity,
        p.in_stock,
        p.images,
        p.deleted_at,
        front.url as front_image_url,
        back.url as back_image_url,
        COUNT(pv.id) as variant_count,
        COALESCE(SUM(pv.stock_quantity), 0) as variant_stock
      FROM products p
      LEFT JOIN media_library front ON front.id = p.front_image_id
      LEFT JOIN media_library back ON back.id = p.back_image_id
      LEFT JOIN product_variants pv ON pv.product_id = p.id
      WHERE p.deleted_at IS NULL
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `).all()

    const seoRow = await c.env.DB.prepare(
      "SELECT value FROM site_content WHERE key = 'seo_settings' LIMIT 1",
    ).first() as { value?: string } | null

    const products = (results || []).map((product: any) => {
      const hasVariants = Number(product.variant_count || 0) > 0
      const stockQuantity = hasVariants ? Number(product.variant_stock || 0) : Number(product.stock_quantity || 0)
      const fallbackImages = parseJsonArray(product.images).filter((url): url is string => typeof url === 'string' && url.trim().length > 0)

      return {
        id: product.id,
        name: product.name,
        description: product.description,
        price: Number(product.price || 0),
        category: product.category,
        stockQuantity,
        inStock: stockQuantity > 0,
        frontImage: product.front_image_url || fallbackImages[0] || null,
        backImage: product.back_image_url || fallbackImages[1] || null,
        images: fallbackImages,
      }
    })

    const xml = buildGoogleProductFeed(products, parseSeoSettings(seoRow?.value), c.env.FRONTEND_URL)

    return new Response(xml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=900',
      },
    })
  } catch (error) {
    console.error('Product feed generation error:', error)
    return c.text('Error generating product feed', 500)
  }
})

export default productFeedRoutes
