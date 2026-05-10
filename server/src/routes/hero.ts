import { Hono } from 'hono'
import { z } from 'zod'
import { requireManager } from '../middleware/auth'
import type { AppEnv } from '../types/app'

export const heroRoutes = new Hono<AppEnv>()

// Validation schema
const heroSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  description: z.string(),
  ctaText: z.string().optional(),
  textColor: z.string().optional(),
  backgroundType: z.enum(['video', 'image', 'slideshow']).optional(),
  backgroundMediaIds: z.array(z.string()).optional(),
  animationType: z.string().optional(),
  textAnimation: z.string().optional(),
  showGeometricLogo: z.boolean().optional(),
  customLogoId: z.string().optional(),
  logoAnimation: z.string().optional(),
  layerEffect: z.string().optional(),
  splitEffect: z.string().optional(),
  transitionInterval: z.number().optional(),
  blendMode: z.string().optional(),
  overlayOpacity: z.number().optional(),
})

// GET /hero - Get active hero content (public)
heroRoutes.get('/', async (c) => {
  try {
    const hero = await c.env.DB.prepare(
      'SELECT * FROM hero_content WHERE is_active = 1 LIMIT 1'
    ).first() as any

    if (!hero) {
      return c.json({ success: false, error: 'No active hero content' }, 404)
    }

    // Fetch media URLs if background media IDs exist
    let backgroundMedia: any[] = []
    if (hero.background_media_ids) {
      const mediaIds = JSON.parse(hero.background_media_ids)
      if (mediaIds.length > 0) {
        const placeholders = mediaIds.map(() => '?').join(',')
        const { results } = await c.env.DB.prepare(
          `SELECT id, url, type FROM media_library WHERE id IN (${placeholders})`
        ).bind(...mediaIds).all()
        // Preserve admin-configured media order and skip any deleted media IDs
        const mediaById = new Map((results as any[]).map((m: any) => [m.id, m]))
        backgroundMedia = mediaIds
          .map((id: string) => mediaById.get(id))
          .filter(Boolean) as any[]
      }
    }

    // Fetch custom logo if exists
    let customLogo = null
    if (hero.custom_logo_id) {
      const logo = await c.env.DB.prepare(
        'SELECT id, url, type FROM media_library WHERE id = ?'
      ).bind(hero.custom_logo_id).first() as any
      customLogo = logo
    }

    return c.json({
      success: true,
      data: {
        id: hero.id,
        title: hero.title,
        subtitle: hero.subtitle,
        description: hero.description,
        ctaText: hero.cta_text,
        textColor: hero.text_color,
        backgroundType: hero.background_type,
        backgroundMedia,
        animationType: hero.animation_type,
        textAnimation: hero.text_animation,
        showGeometricLogo: Boolean(hero.show_geometric_logo),
        customLogo,
        logoAnimation: hero.logo_animation,
        layerEffect: hero.layer_effect,
        splitEffect: hero.split_effect,
        transitionInterval: hero.transition_interval,
        blendMode: hero.blend_mode,
        overlayOpacity: hero.overlay_opacity,
      },
    })
  } catch (error) {
    console.error('Get hero error:', error)
    return c.json({ success: false, error: 'Failed to fetch hero content' }, 500)
  }
})

// PUT /hero/:id - Update hero content (manager+)
heroRoutes.put('/:id', ...requireManager, async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const validated = heroSchema.partial().parse(body)

    // Check if hero exists
    const existing = await c.env.DB.prepare(
      'SELECT id FROM hero_content WHERE id = ?'
    ).bind(id).first()

    if (!existing) {
      return c.json({ success: false, error: 'Hero content not found' }, 404)
    }

    // Build update query
    const updates: string[] = []
    const params: any[] = []

    if (validated.title !== undefined) {
      updates.push('title = ?')
      params.push(validated.title)
    }
    if (validated.subtitle !== undefined) {
      updates.push('subtitle = ?')
      params.push(validated.subtitle)
    }
    if (validated.description !== undefined) {
      updates.push('description = ?')
      params.push(validated.description)
    }
    if (validated.ctaText !== undefined) {
      updates.push('cta_text = ?')
      params.push(validated.ctaText)
    }
    if (validated.textColor !== undefined) {
      updates.push('text_color = ?')
      params.push(validated.textColor)
    }
    if (validated.backgroundType !== undefined) {
      updates.push('background_type = ?')
      params.push(validated.backgroundType)
    }
    if (validated.backgroundMediaIds !== undefined) {
      updates.push('background_media_ids = ?')
      params.push(JSON.stringify(validated.backgroundMediaIds))
    }
    if (validated.animationType !== undefined) {
      updates.push('animation_type = ?')
      params.push(validated.animationType)
    }
    if (validated.textAnimation !== undefined) {
      updates.push('text_animation = ?')
      params.push(validated.textAnimation)
    }
    if (validated.showGeometricLogo !== undefined) {
      updates.push('show_geometric_logo = ?')
      params.push(validated.showGeometricLogo ? 1 : 0)
    }
    if (validated.customLogoId !== undefined) {
      updates.push('custom_logo_id = ?')
      params.push(validated.customLogoId)
    }
    if (validated.logoAnimation !== undefined) {
      updates.push('logo_animation = ?')
      params.push(validated.logoAnimation)
    }
    if (validated.layerEffect !== undefined) {
      updates.push('layer_effect = ?')
      params.push(validated.layerEffect)
    }
    if (validated.splitEffect !== undefined) {
      updates.push('split_effect = ?')
      params.push(validated.splitEffect)
    }
    if (validated.transitionInterval !== undefined) {
      updates.push('transition_interval = ?')
      params.push(validated.transitionInterval)
    }
    if (validated.blendMode !== undefined) {
      updates.push('blend_mode = ?')
      params.push(validated.blendMode)
    }
    if (validated.overlayOpacity !== undefined) {
      updates.push('overlay_opacity = ?')
      params.push(validated.overlayOpacity)
    }

    updates.push('updated_at = ?')
    params.push(new Date().toISOString())
    params.push(id)

    await c.env.DB.prepare(
      `UPDATE hero_content SET ${updates.join(', ')} WHERE id = ?`
    ).bind(...params).run()

    return c.json({ success: true, message: 'Hero content updated successfully' })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Update hero error:', error)
    return c.json({ success: false, error: 'Failed to update hero content' }, 500)
  }
})

export default heroRoutes
