import { Hono } from 'hono'
import { requireManager } from '../middleware/auth'
import { generateId } from '../utils/auth'
import { z } from 'zod'
import type { AppEnv } from '../types/app'

export const contentRoutes = new Hono<AppEnv>()

// Validation schema
const contentSchema = z.object({
  key: z.string().min(1),
  value: z.string(),
  type: z.enum(['text', 'html', 'json', 'image']).default('text'),
})

// GET /content - Get all site content (public)
contentRoutes.get('/', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      'SELECT id, key, value, type, updated_at FROM site_content ORDER BY key'
    ).all()

    const content: Record<string, any> = {}
    results.forEach((item: any) => {
      content[item.key] = {
        value: item.value,
        type: item.type,
        updatedAt: item.updated_at,
      }
    })

    return c.json({ success: true, data: content })
  } catch (error) {
    console.error('Get content error:', error)
    return c.json({ success: false, error: 'Failed to fetch content' }, 500)
  }
})

// GET /content/:key - Get specific content (public)
contentRoutes.get('/:key', async (c) => {
  try {
    const key = c.req.param('key')

    const content = await c.env.DB.prepare(
      'SELECT id, key, value, type, updated_at FROM site_content WHERE key = ?'
    ).bind(key).first() as any

    if (!content) {
      return c.json({ success: false, error: 'Content not found' }, 404)
    }

    return c.json({
      success: true,
      data: {
        key: content.key,
        value: content.value,
        type: content.type,
        updatedAt: content.updated_at,
      },
    })
  } catch (error) {
    console.error('Get content error:', error)
    return c.json({ success: false, error: 'Failed to fetch content' }, 500)
  }
})

// PUT /content/:key - Update content (manager+)
contentRoutes.put('/:key', ...requireManager, async (c) => {
  try {
    const key = c.req.param('key')
    const body = await c.req.json()
    const validated = contentSchema.omit({ key: true }).parse(body)
    
    const user = c.get('user') as any

    // Check if content exists
    const existing = await c.env.DB.prepare(
      'SELECT id FROM site_content WHERE key = ?'
    ).bind(key).first()

    const now = new Date().toISOString()

    if (key === 'home_grid' && validated.type === 'json') {
      try {
        const obj = JSON.parse(validated.value || '{}')
        if (obj.hoverEffect !== undefined && !['none', 'product_media', 'video_first', 'scale', 'swap'].includes(obj.hoverEffect)) throw new Error('Invalid hoverEffect')
        if (obj.backdropImageUrl && typeof obj.backdropImageUrl !== 'string') throw new Error('Invalid backdropImageUrl')
        if (obj.backdropMediaUrl && typeof obj.backdropMediaUrl !== 'string') throw new Error('Invalid backdropMediaUrl')
        if (obj.backdropMediaType !== undefined && !['image', 'video'].includes(obj.backdropMediaType)) throw new Error('Invalid backdropMediaType')
        if (obj.backdropMediaFit !== undefined && !['cover', 'contain'].includes(obj.backdropMediaFit)) throw new Error('Invalid backdropMediaFit')
        if (obj.backdropMediaOpacity !== undefined && typeof obj.backdropMediaOpacity !== 'number') throw new Error('Invalid backdropMediaOpacity')
        if (obj.backdropOverlayOpacity !== undefined && typeof obj.backdropOverlayOpacity !== 'number') throw new Error('Invalid backdropOverlayOpacity')
        if (obj.garmentOpacity !== undefined && typeof obj.garmentOpacity !== 'number') throw new Error('Invalid garmentOpacity')
        const tiles: any[] = [...(obj.fixed || []), ...(obj.pool || [])]
        for (const t of tiles) {
          if (!t || typeof t !== 'object') throw new Error('Invalid tile')
          if (!t.type) throw new Error('Missing type')
          if (t.type === 'product') {
            if (!t.productId && !t.productIds) throw new Error('Missing product reference')
          } else {
            if (!t.mediaUrl && !(t.variants && t.variants.length)) throw new Error('Missing mediaUrl or variants')
          }
          if (t.variants && !Array.isArray(t.variants)) throw new Error('variants must be array')
          if (t.swapIntervalSec && typeof t.swapIntervalSec !== 'number') throw new Error('swapIntervalSec must be number')
        }
      } catch (e) {
        return c.json({ success: false, error: 'Invalid home_grid JSON' }, 400)
      }
    }

    if (existing) {
      // Update existing
      await c.env.DB.prepare(
        'UPDATE site_content SET value = ?, type = ?, updated_by = ?, updated_at = ? WHERE key = ?'
      ).bind(validated.value, validated.type, user?.userId || null, now, key).run()
    } else {
      // Create new
      const contentId = generateId('content')
      await c.env.DB.prepare(
        'INSERT INTO site_content (id, key, value, type, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).bind(contentId, key, validated.value, validated.type, user?.userId || null, now).run()
    }

    return c.json({ success: true, message: 'Content updated successfully' })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Update content error:', error)
    return c.json({ success: false, error: 'Failed to update content' }, 500)
  }
})

// POST /content - Create new content (manager+)
contentRoutes.post('/', ...requireManager, async (c) => {
  try {
    const body = await c.req.json()
    const validated = contentSchema.parse(body)
    if (validated.key === 'home_grid' && validated.type === 'json') {
      try {
        const obj = JSON.parse(validated.value || '{}')
        if (obj.hoverEffect !== undefined && !['none', 'product_media', 'video_first', 'scale', 'swap'].includes(obj.hoverEffect)) throw new Error('Invalid hoverEffect')
        if (obj.backdropImageUrl && typeof obj.backdropImageUrl !== 'string') throw new Error('Invalid backdropImageUrl')
        if (obj.backdropMediaUrl && typeof obj.backdropMediaUrl !== 'string') throw new Error('Invalid backdropMediaUrl')
        if (obj.backdropMediaType !== undefined && !['image', 'video'].includes(obj.backdropMediaType)) throw new Error('Invalid backdropMediaType')
        if (obj.backdropMediaFit !== undefined && !['cover', 'contain'].includes(obj.backdropMediaFit)) throw new Error('Invalid backdropMediaFit')
        if (obj.backdropMediaOpacity !== undefined && typeof obj.backdropMediaOpacity !== 'number') throw new Error('Invalid backdropMediaOpacity')
        if (obj.backdropOverlayOpacity !== undefined && typeof obj.backdropOverlayOpacity !== 'number') throw new Error('Invalid backdropOverlayOpacity')
        if (obj.garmentOpacity !== undefined && typeof obj.garmentOpacity !== 'number') throw new Error('Invalid garmentOpacity')
        const tiles: any[] = [...(obj.fixed || []), ...(obj.pool || [])]
        for (const t of tiles) {
          if (!t || typeof t !== 'object') throw new Error('Invalid tile')
          if (!t.type) throw new Error('Missing type')
          if (t.type === 'product') {
            if (!t.productId && !t.productIds) throw new Error('Missing product reference')
          } else {
            if (!t.mediaUrl && !(t.variants && Array.isArray(t.variants) && t.variants.length)) throw new Error('Missing mediaUrl or variants')
            if (t.backMediaUrl && typeof t.backMediaUrl !== 'string') throw new Error('Invalid backMediaUrl')
            if (t.hoverVideoUrl && typeof t.hoverVideoUrl !== 'string') throw new Error('Invalid hoverVideoUrl')
          }
          if (t.variants && !Array.isArray(t.variants)) throw new Error('variants must be array')
          if (t.swapIntervalSec && typeof t.swapIntervalSec !== 'number') throw new Error('swapIntervalSec must be number')
        }
      } catch (e) {
        return c.json({ success: false, error: 'Invalid home_grid JSON' }, 400)
      }
    }
    
    const user = c.get('user') as any

    // Check if key already exists
    const existing = await c.env.DB.prepare(
      'SELECT id FROM site_content WHERE key = ?'
    ).bind(validated.key).first()

    if (existing) {
      return c.json({ success: false, error: 'Content key already exists' }, 400)
    }

    const contentId = generateId('content')
    const now = new Date().toISOString()

    await c.env.DB.prepare(
      'INSERT INTO site_content (id, key, value, type, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(contentId, validated.key, validated.value, validated.type, user?.userId || null, now).run()

    return c.json({
      success: true,
      data: {
        id: contentId,
        ...validated,
        updatedAt: now,
      },
    }, 201)
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Create content error:', error)
    return c.json({ success: false, error: 'Failed to create content' }, 500)
  }
})

// DELETE /content/:key - Delete content (manager+)
contentRoutes.delete('/:key', ...requireManager, async (c) => {
  try {
    const key = c.req.param('key')

    const existing = await c.env.DB.prepare(
      'SELECT id FROM site_content WHERE key = ?'
    ).bind(key).first()

    if (!existing) {
      return c.json({ success: false, error: 'Content not found' }, 404)
    }

    await c.env.DB.prepare(
      'DELETE FROM site_content WHERE key = ?'
    ).bind(key).run()

    return c.json({ success: true, message: 'Content deleted successfully' })
  } catch (error) {
    console.error('Delete content error:', error)
    return c.json({ success: false, error: 'Failed to delete content' }, 500)
  }
})
