import { Hono } from 'hono'
import { authenticate, requireManager } from '../middleware/auth'
import { generateId } from '../utils/auth'
import { logAudit, getRequestMeta } from '../utils/audit'
import { sendBackInStockNotifications } from './stockNotifications'
import { z } from 'zod'
import type { AppEnv } from '../types/app'
import {
  distributeStockAcrossVariants,
  productHasVariants,
  recalculateProductInventory,
  recordInventoryMovement,
} from '../utils/inventory'

export const productRoutes = new Hono<AppEnv>()

const clearableMediaIdSchema = z.preprocess(
  (value) => value === '' ? null : value,
  z.string().nullable().optional()
)

// Validation schema
const productSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  price: z.number().positive(),
  category: z.string().min(1),
  stockQuantity: z.number().int().min(0),
  images: z.array(z.string().url()).optional().default([]),
  features: z.array(z.string()),
  frontImageId: clearableMediaIdSchema,
  hoverVideoId: clearableMediaIdSchema,
  backImageId: clearableMediaIdSchema,
  videoAudioEnabled: z.boolean().optional(),
  textEffect: z.string().optional(),
  textEffectColor: z.string().optional(),
  scrollAnimation: z.string().optional(),
  hoverAnimation: z.string().optional(),
})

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

function buildProductImages(frontImage: string | null, imagesValue: unknown, backImage: string | null) {
  const fallbackImages = parseJsonArray(imagesValue).filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
  const mergedImages = [frontImage, ...fallbackImages, backImage].filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
  return Array.from(new Set(mergedImages))
}

async function fetchMediaUrl(db: AppEnv['Bindings']['DB'], mediaId: unknown) {
  if (typeof mediaId !== 'string' || !mediaId.trim()) return null

  const media = await db.prepare('SELECT url FROM media_library WHERE id = ?')
    .bind(mediaId)
    .first() as { url?: string | null } | null

  return media?.url || null
}

// GET /products - Get all products (public)
productRoutes.get('/', async (c) => {
  try {
    const category = c.req.query('category')

    let query = 'SELECT * FROM products WHERE deleted_at IS NULL'
    const params: any[] = []

    if (category && category !== 'ALL') {
      query += ' AND category = ?'
      params.push(category)
    }

    query += ' ORDER BY created_at DESC'

    const { results } = await c.env.DB.prepare(query).bind(...params).all()

    // Fetch media URLs for products
    const products = await Promise.all(results.map(async (p: any) => {
      let frontImage = null
      let hoverVideo = null
      let backImage = null
      const variantSummary = await c.env.DB.prepare(
        `SELECT COUNT(*) as variant_count, COALESCE(SUM(stock_quantity), 0) as total_stock
         FROM product_variants
         WHERE product_id = ?`
      ).bind(p.id).first() as any
      const variantCount = Number(variantSummary?.variant_count || 0)
      const hasVariants = variantCount > 0
      const stockQuantity = hasVariants ? Number(variantSummary?.total_stock || 0) : Number(p.stock_quantity || 0)
      const inStock = stockQuantity > 0

      const rawImages = parseJsonArray(p.images).filter((url): url is string => typeof url === 'string' && url.trim().length > 0)

      // Fetch front image URL
      frontImage = await fetchMediaUrl(c.env.DB, p.front_image_id)

      // Fetch hover video URL
      hoverVideo = await fetchMediaUrl(c.env.DB, p.hover_video_id)

      // Fetch back image URL
      backImage = await fetchMediaUrl(c.env.DB, p.back_image_id)

      return {
        id: p.id,
        name: p.name,
        description: p.description,
        price: p.price,
        category: p.category,
        stockQuantity,
        variantCount,
        hasVariants,
        images: buildProductImages(frontImage, rawImages, backImage),
        rawImages,
        features: JSON.parse(p.features),
        inStock,
        frontImageId: p.front_image_id || '',
        frontImage,
        hoverVideoId: p.hover_video_id || '',
        hoverVideo,
        backImageId: p.back_image_id || '',
        backImage,
        videoAudioEnabled: Boolean(p.video_audio_enabled),
        textEffect: p.text_effect || 'none',
        textEffectColor: p.text_effect_color || '#ffffff',
        scrollAnimation: p.scroll_animation || 'fadeInUp',
        hoverAnimation: p.hover_animation || 'scale',
        createdAt: p.created_at,
      }
    }))

    return c.json({ success: true, data: products })
  } catch (error) {
    console.error('Get products error:', error)
    return c.json({ success: false, error: 'Failed to fetch products' }, 500)
  }
})

// GET /products/:id - Get single product (public)
productRoutes.get('/:id', async (c) => {
  try {
    const id = c.req.param('id')!

    const product = await c.env.DB.prepare(
      'SELECT * FROM products WHERE id = ? AND deleted_at IS NULL'
    ).bind(id).first() as any

    if (!product) {
      return c.json({ success: false, error: 'Product not found' }, 404)
    }

    const variantSummary = await c.env.DB.prepare(
      `SELECT COUNT(*) as variant_count, COALESCE(SUM(stock_quantity), 0) as total_stock
       FROM product_variants
       WHERE product_id = ?`
    ).bind(id).first() as any
    const variantCount = Number(variantSummary?.variant_count || 0)
    const hasVariants = variantCount > 0
    const stockQuantity = hasVariants ? Number(variantSummary?.total_stock || 0) : Number(product.stock_quantity || 0)
    const inStock = stockQuantity > 0

    // Fetch media URLs
    let frontImage = null
    let hoverVideo = null
    let backImage = null

    const rawImages = parseJsonArray(product.images).filter((url): url is string => typeof url === 'string' && url.trim().length > 0)

    frontImage = await fetchMediaUrl(c.env.DB, product.front_image_id)
    hoverVideo = await fetchMediaUrl(c.env.DB, product.hover_video_id)
    backImage = await fetchMediaUrl(c.env.DB, product.back_image_id)

    return c.json({
      success: true,
      data: {
        id: product.id,
        name: product.name,
        description: product.description,
        price: product.price,
        category: product.category,
        stockQuantity,
        variantCount,
        hasVariants,
        images: buildProductImages(frontImage, rawImages, backImage),
        rawImages,
        features: JSON.parse(product.features),
        inStock,
        frontImageId: product.front_image_id || '',
        frontImage,
        hoverVideoId: product.hover_video_id || '',
        hoverVideo,
        backImageId: product.back_image_id || '',
        backImage,
        videoAudioEnabled: Boolean(product.video_audio_enabled),
        textEffect: product.text_effect || 'none',
        textEffectColor: product.text_effect_color || '#ffffff',
        scrollAnimation: product.scroll_animation || 'fadeInUp',
        hoverAnimation: product.hover_animation || 'scale',
        createdAt: product.created_at,
      },
    })
  } catch (error) {
    console.error('Get product error:', error)
    return c.json({ success: false, error: 'Failed to fetch product' }, 500)
  }
})

// POST /products - Create product (manager+)
productRoutes.post('/', ...requireManager, async (c) => {
  try {
    const user = c.get('user')
    const body = await c.req.json()
    const validated = productSchema.parse(body)

    const productId = generateId('product')
    const now = new Date().toISOString()

    await c.env.DB.prepare(
      `INSERT INTO products(
  id, name, description, price, category, stock_quantity,
  images, features, in_stock,
  front_image_id, hover_video_id, back_image_id, video_audio_enabled,
  text_effect, text_effect_color, scroll_animation, hover_animation,
  created_at, updated_at
) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      productId,
      validated.name,
      validated.description,
      validated.price,
      validated.category,
      validated.stockQuantity,
      JSON.stringify(validated.images || []),
      JSON.stringify(validated.features),
      validated.stockQuantity > 0 ? 1 : 0,
      validated.frontImageId || null,
      validated.hoverVideoId || null,
      validated.backImageId || null,
      validated.videoAudioEnabled ? 1 : 0,
      validated.textEffect || 'none',
      validated.textEffectColor || '#ffffff',
      validated.scrollAnimation || 'fadeInUp',
      validated.hoverAnimation || 'scale',
      now,
      now
    ).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'product.create',
      targetType: 'product',
      targetId: productId,
      details: {
        name: validated.name,
        stockQuantity: validated.stockQuantity,
        category: validated.category,
      },
      ...getRequestMeta(c),
    })

    return c.json({
      success: true,
      data: {
        id: productId,
        ...validated,
        inStock: validated.stockQuantity > 0,
        createdAt: now,
      },
    }, 201)
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Create product error:', error)
    return c.json({ success: false, error: 'Failed to create product' }, 500)
  }
})

// PUT /products/:id - Update product (manager+)
productRoutes.put('/:id', ...requireManager, async (c) => {
  try {
    const user = c.get('user')
    const id = c.req.param('id')!
    const body = await c.req.json()
    const validated = productSchema.partial().parse(body)

    // Check if product exists
    // Check if product exists
    const existing = await c.env.DB.prepare(
      'SELECT id, name, stock_quantity, front_image_id, back_image_id FROM products WHERE id = ? AND deleted_at IS NULL'
    ).bind(id).first() as any

    if (!existing) {
      return c.json({ success: false, error: 'Product not found' }, 404)
    }

    const hasVariants = await productHasVariants(c.env.DB, id)
    const existingStockQuantity = Number(existing.stock_quantity || 0)
    const requestedStockQuantity = validated.stockQuantity
    const syncVariantStock =
      hasVariants &&
      requestedStockQuantity !== undefined &&
      requestedStockQuantity !== existingStockQuantity

    // Build update query
    const updates: string[] = []
    const params: any[] = []
    let images = validated.images

    if (images !== undefined) {
      const mediaUrlsToRemove = await Promise.all([
        validated.frontImageId === null ? fetchMediaUrl(c.env.DB, existing.front_image_id) : null,
        validated.backImageId === null ? fetchMediaUrl(c.env.DB, existing.back_image_id) : null,
      ])
      const removableUrls = mediaUrlsToRemove.filter((url): url is string => typeof url === 'string' && url.length > 0)

      if (removableUrls.length > 0) {
        images = images.filter((image) => !removableUrls.includes(image))
      }
    }

    if (validated.name !== undefined) {
      updates.push('name = ?')
      params.push(validated.name)
    }
    if (validated.description !== undefined) {
      updates.push('description = ?')
      params.push(validated.description)
    }
    if (validated.price !== undefined) {
      updates.push('price = ?')
      params.push(validated.price)
    }
    if (validated.category !== undefined) {
      updates.push('category = ?')
      params.push(validated.category)
    }
    if (validated.stockQuantity !== undefined && !hasVariants) {
      updates.push('stock_quantity = ?')
      params.push(validated.stockQuantity)
      updates.push('in_stock = ?')
      params.push(validated.stockQuantity > 0 ? 1 : 0)
    }
    if (images !== undefined) {
      updates.push('images = ?')
      params.push(JSON.stringify(images))
    }
    if (validated.features !== undefined) {
      updates.push('features = ?')
      params.push(JSON.stringify(validated.features))
    }
    if (validated.frontImageId !== undefined) {
      updates.push('front_image_id = ?')
      params.push(validated.frontImageId || null)
    }
    if (validated.hoverVideoId !== undefined) {
      updates.push('hover_video_id = ?')
      params.push(validated.hoverVideoId || null)
    }
    if (validated.backImageId !== undefined) {
      updates.push('back_image_id = ?')
      params.push(validated.backImageId || null)
    }
    if (validated.videoAudioEnabled !== undefined) {
      updates.push('video_audio_enabled = ?')
      params.push(validated.videoAudioEnabled ? 1 : 0)
    }
    if (validated.textEffect !== undefined) {
      updates.push('text_effect = ?')
      params.push(validated.textEffect)
    }
    if (validated.textEffectColor !== undefined) {
      updates.push('text_effect_color = ?')
      params.push(validated.textEffectColor)
    }
    if (validated.scrollAnimation !== undefined) {
      updates.push('scroll_animation = ?')
      params.push(validated.scrollAnimation)
    }
    if (validated.hoverAnimation !== undefined) {
      updates.push('hover_animation = ?')
      params.push(validated.hoverAnimation)
    }

    updates.push('updated_at = ?')
    params.push(new Date().toISOString())
    params.push(id)

    if (updates.length > 1) {
      await c.env.DB.prepare(
        `UPDATE products SET ${updates.join(', ')} WHERE id = ? `
      ).bind(...params).run()
    }

    if (!hasVariants && validated.stockQuantity !== undefined && validated.stockQuantity !== existingStockQuantity) {
      await recordInventoryMovement(c.env.DB, {
        productId: id,
        changeAmount: Math.abs(validated.stockQuantity - existingStockQuantity),
        direction: validated.stockQuantity > existingStockQuantity ? 'increase' : 'decrease',
        reason: 'admin_product_stock_update',
        actorType: 'admin',
        actorId: user.userId,
        snapshot: {
          previousQuantity: existingStockQuantity,
          newQuantity: validated.stockQuantity,
        },
      })
    }

    if (syncVariantStock && requestedStockQuantity !== undefined) {
      const { results: variantRows } = await c.env.DB.prepare(
        'SELECT id, stock_quantity FROM product_variants WHERE product_id = ? ORDER BY color, size'
      ).bind(id).all() as { results: Array<{ id: string; stock_quantity?: number | null }> }

      const variantStockUpdates = distributeStockAcrossVariants(variantRows || [], requestedStockQuantity)

      for (const variant of variantStockUpdates) {
        if (variant.stockQuantity === variant.previousStock) {
          continue
        }

        await c.env.DB.prepare(
          'UPDATE product_variants SET stock_quantity = ?, updated_at = ? WHERE id = ?'
        ).bind(variant.stockQuantity, new Date().toISOString(), variant.id).run()

        await recordInventoryMovement(c.env.DB, {
          productId: id,
          variantId: variant.id,
          changeAmount: Math.abs(variant.stockQuantity - variant.previousStock),
          direction: variant.stockQuantity > variant.previousStock ? 'increase' : 'decrease',
          reason: 'admin_product_stock_sync',
          actorType: 'admin',
          actorId: user.userId,
          snapshot: {
            previousQuantity: variant.previousStock,
            newQuantity: variant.stockQuantity,
          },
        })
      }

      await recalculateProductInventory(c.env.DB, id)
    } else if (hasVariants && requestedStockQuantity !== undefined) {
      await recalculateProductInventory(c.env.DB, id)
    }

    // Trigger back-in-stock notifications if stock went from 0 to > 0
    let notificationResult = null
    const oldStock = existingStockQuantity
    const newStock = hasVariants
      ? (requestedStockQuantity !== undefined ? requestedStockQuantity : existingStockQuantity)
      : validated.stockQuantity

    if (oldStock === 0 && newStock !== undefined && newStock > 0) {
      const productUrl = `https://example.com/product/${id}`
      const resendKey = (c.env as any).RESEND_API_KEY

      if (resendKey) {
        notificationResult = await sendBackInStockNotifications(
          c.env.DB,
          resendKey,
          id,     // productId
          null,   // variantId (null for simple products)
          existing.name,
          productUrl
        )
      }
    }

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'product.update',
      targetType: 'product',
      targetId: id,
      details: validated,
      ...getRequestMeta(c),
    })

    return c.json({
      success: true,
      message: 'Product updated successfully',
      notifications: notificationResult
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Update product error:', error)
    return c.json({ success: false, error: 'Failed to update product' }, 500)
  }
})

// DELETE /products/:id - Soft delete product (manager+)
productRoutes.delete('/:id', ...requireManager, async (c) => {
  try {
    const user = c.get('user')
    const id = c.req.param('id')!

    const existing = await c.env.DB.prepare(
      'SELECT id FROM products WHERE id = ? AND deleted_at IS NULL'
    ).bind(id).first()

    if (!existing) {
      return c.json({ success: false, error: 'Product not found' }, 404)
    }

    await c.env.DB.prepare(
      'UPDATE products SET deleted_at = ? WHERE id = ?'
    ).bind(new Date().toISOString(), id).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'product.delete',
      targetType: 'product',
      targetId: id,
      ...getRequestMeta(c),
    })

    return c.json({ success: true, message: 'Product deleted successfully' })
  } catch (error) {
    console.error('Delete product error:', error)
    return c.json({ success: false, error: 'Failed to delete product' }, 500)
  }
})

// ==================== VARIANT ROUTES ====================

// Preset colors list (single colors + half/half combos)
const PRESET_COLORS = [
  { name: 'Black', code: '#000000' },
  { name: 'White', code: '#FFFFFF' },
  { name: 'Red', code: '#FF0000' },
  { name: 'Blue', code: '#0000FF' },
  { name: 'Navy', code: '#000080' },
  { name: 'Green', code: '#008000' },
  { name: 'Yellow', code: '#FFFF00' },
  { name: 'Orange', code: '#FFA500' },
  { name: 'Purple', code: '#800080' },
  { name: 'Pink', code: '#FFC0CB' },
  { name: 'Gray', code: '#808080' },
  { name: 'Brown', code: '#8B4513' },
  { name: 'Beige', code: '#F5F5DC' },
  { name: 'Cream', code: '#FFFDD0' },
  // Half/Half combos
  { name: 'Black/White', code: '#000000/#FFFFFF' },
  { name: 'Black/Red', code: '#000000/#FF0000' },
  { name: 'Black/Yellow', code: '#000000/#FFFF00' },
  { name: 'Black/Blue', code: '#000000/#0000FF' },
  { name: 'White/Red', code: '#FFFFFF/#FF0000' },
  { name: 'White/Blue', code: '#FFFFFF/#0000FF' },
  { name: 'Red/White', code: '#FF0000/#FFFFFF' },
  { name: 'Navy/White', code: '#000080/#FFFFFF' },
  { name: 'Blue/Yellow', code: '#0000FF/#FFFF00' },
  { name: 'Red/Black', code: '#FF0000/#000000' },
]

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']

// GET /products/config/variants - Get preset colors and sizes
productRoutes.get('/config/variants', async (c) => {
  return c.json({
    success: true,
    data: {
      colors: PRESET_COLORS,
      sizes: SIZES,
    }
  })
})

// Validation schema for variants
const variantSchema = z.object({
  color: z.string().min(1),
  colorCode: z.string().optional(),
  size: z.enum(['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']),
  sku: z.string().optional(),
  stockQuantity: z.number().int().min(0),
  imageUrl: z.string().optional(),
})

// GET /products/:id/variants - Get all variants for a product
productRoutes.get('/:id/variants', async (c) => {
  try {
    const productId = c.req.param('id')!

    const { results } = await c.env.DB.prepare(
      'SELECT * FROM product_variants WHERE product_id = ? ORDER BY color, size'
    ).bind(productId).all()

    const variants = results.map((v: any) => ({
      id: v.id,
      productId: v.product_id,
      color: v.color,
      colorCode: v.color_code,
      size: v.size,
      sku: v.sku,
      stockQuantity: v.stock_quantity,
      imageUrl: v.image_url,
      createdAt: v.created_at,
      updatedAt: v.updated_at,
    }))

    return c.json({ success: true, data: variants })
  } catch (error) {
    console.error('Get variants error:', error)
    return c.json({ success: false, error: 'Failed to fetch variants' }, 500)
  }
})

// POST /products/:id/variants - Create a variant (manager+)
productRoutes.post('/:id/variants', ...requireManager, async (c) => {
  try {
    const user = c.get('user')
    const productId = c.req.param('id')!
    const body = await c.req.json()
    const validated = variantSchema.parse(body)

    // Check product exists
    const product = await c.env.DB.prepare(
      'SELECT id FROM products WHERE id = ? AND deleted_at IS NULL'
    ).bind(productId).first()

    if (!product) {
      return c.json({ success: false, error: 'Product not found' }, 404)
    }

    // Check if variant already exists for this color/size
    const existing = await c.env.DB.prepare(
      'SELECT id FROM product_variants WHERE product_id = ? AND color = ? AND size = ?'
    ).bind(productId, validated.color, validated.size).first()

    if (existing) {
      return c.json({ success: false, error: 'Variant already exists for this color/size' }, 400)
    }

    const variantId = generateId('variant')
    const now = new Date().toISOString()

    await c.env.DB.prepare(
      `INSERT INTO product_variants(
  id, product_id, color, color_code, size, sku, stock_quantity, image_url,
  created_at, updated_at
) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      variantId,
      productId,
      validated.color,
      validated.colorCode || null,
      validated.size,
      validated.sku || null,
      validated.stockQuantity,
      validated.imageUrl || null,
      now,
      now
    ).run()

    await recalculateProductInventory(c.env.DB, productId)
    if (validated.stockQuantity > 0) {
      await recordInventoryMovement(c.env.DB, {
        productId,
        variantId,
        changeAmount: validated.stockQuantity,
        direction: 'increase',
        reason: 'admin_variant_create',
        actorType: 'admin',
        actorId: user.userId,
        snapshot: validated,
      })
    }

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'variant.update',
      targetType: 'variant',
      targetId: variantId,
      details: { productId, ...validated },
      ...getRequestMeta(c),
    })

    return c.json({
      success: true,
      data: {
        id: variantId,
        productId,
        ...validated,
        createdAt: now,
      },
    }, 201)
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Create variant error:', error)
    return c.json({ success: false, error: 'Failed to create variant' }, 500)
  }
})

// PUT /products/variants/:variantId - Update a variant (manager+)
productRoutes.put('/variants/:variantId', ...requireManager, async (c) => {
  try {
    const user = c.get('user')
    const variantId = c.req.param('variantId')!
    const body = await c.req.json()
    const validated = variantSchema.partial().parse(body)

    // Fetch existing variant to check old stock
    const existing = await c.env.DB.prepare(
      'SELECT id, product_id, stock_quantity FROM product_variants WHERE id = ?'
    ).bind(variantId).first() as any

    if (!existing) {
      return c.json({ success: false, error: 'Variant not found' }, 404)
    }

    const oldStock = existing.stock_quantity || 0
    const newStock = validated.stockQuantity

    const updates: string[] = []
    const params: any[] = []

    if (validated.color !== undefined) {
      updates.push('color = ?')
      params.push(validated.color)
    }
    if (validated.colorCode !== undefined) {
      updates.push('color_code = ?')
      params.push(validated.colorCode)
    }
    if (validated.size !== undefined) {
      updates.push('size = ?')
      params.push(validated.size)
    }
    if (validated.sku !== undefined) {
      updates.push('sku = ?')
      params.push(validated.sku)
    }
    if (validated.stockQuantity !== undefined) {
      updates.push('stock_quantity = ?')
      params.push(validated.stockQuantity)
    }
    if (validated.imageUrl !== undefined) {
      updates.push('image_url = ?')
      params.push(validated.imageUrl)
    }

    updates.push('updated_at = ?')
    params.push(new Date().toISOString())
    params.push(variantId)

    await c.env.DB.prepare(
      `UPDATE product_variants SET ${updates.join(', ')} WHERE id = ? `
    ).bind(...params).run()

    await recalculateProductInventory(c.env.DB, existing.product_id)

    if (validated.stockQuantity !== undefined && validated.stockQuantity !== oldStock) {
      await recordInventoryMovement(c.env.DB, {
        productId: existing.product_id,
        variantId,
        changeAmount: Math.abs(validated.stockQuantity - oldStock),
        direction: validated.stockQuantity > oldStock ? 'increase' : 'decrease',
        reason: 'admin_variant_stock_update',
        actorType: 'admin',
        actorId: user.userId,
        snapshot: {
          previousQuantity: oldStock,
          newQuantity: validated.stockQuantity,
        },
      })
    }

    // Trigger back-in-stock notifications if stock went from 0 to > 0
    let notificationResult = null
    if (oldStock === 0 && newStock !== undefined && newStock > 0) {
      // Fetch product name for email
      const product = await c.env.DB.prepare(
        'SELECT name FROM products WHERE id = ?'
      ).bind(existing.product_id).first() as any

      const productName = product?.name || 'Product'
      const productUrl = `https://example.com/product/${existing.product_id}`

      const resendKey = (c.env as any).RESEND_API_KEY
      if (resendKey) {
        notificationResult = await sendBackInStockNotifications(
          c.env.DB,
          resendKey,
          existing.product_id, // productId
          variantId,          // variantId
          productName,
          productUrl
        )
      }
    }

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'variant.update',
      targetType: 'variant',
      targetId: variantId,
      details: validated,
      ...getRequestMeta(c),
    })

    return c.json({
      success: true,
      message: 'Variant updated successfully',
      notifications: notificationResult
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Update variant error:', error)
    return c.json({ success: false, error: 'Failed to update variant' }, 500)
  }
})

// DELETE /products/variants/:variantId - Delete a variant (manager+)
productRoutes.delete('/variants/:variantId', ...requireManager, async (c) => {
  try {
    const user = c.get('user')
    const variantId = c.req.param('variantId')!

    const existing = await c.env.DB.prepare(
      'SELECT id, product_id, stock_quantity FROM product_variants WHERE id = ?'
    ).bind(variantId).first() as any

    if (!existing) {
      return c.json({ success: false, error: 'Variant not found' }, 404)
    }

    await c.env.DB.prepare(
      'DELETE FROM product_variants WHERE id = ?'
    ).bind(variantId).run()

    await recalculateProductInventory(c.env.DB, existing.product_id)
    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'variant.update',
      targetType: 'variant',
      targetId: variantId,
      details: { deleted: true, productId: existing.product_id, stockQuantity: existing.stock_quantity },
      ...getRequestMeta(c),
    })

    return c.json({ success: true, message: 'Variant deleted successfully' })
  } catch (error) {
    console.error('Delete variant error:', error)
    return c.json({ success: false, error: 'Failed to delete variant' }, 500)
  }
})
