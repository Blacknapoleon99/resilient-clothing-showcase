import { Hono } from 'hono'
import { z } from 'zod'
import { requireManager } from '../middleware/auth'
import type { AppEnv } from '../types/app'
import { loadSitePasswordGateState, saveSitePasswordGateState } from '../utils/siteSettings'

export const siteSettingsRoutes = new Hono<AppEnv>()

const passwordGateSchema = z.object({
  enabled: z.boolean(),
})

siteSettingsRoutes.get('/password-gate', async (c) => {
  try {
    const state = await loadSitePasswordGateState(c.env.DB)
    c.header('Cache-Control', 'no-store, max-age=0, must-revalidate')
    c.header('Pragma', 'no-cache')
    return c.json({
      success: true,
      data: state,
    })
  } catch (error) {
    console.error('Failed to load site password gate state:', error)
    c.header('Cache-Control', 'no-store, max-age=0, must-revalidate')
    c.header('Pragma', 'no-cache')
    return c.json({ success: false, error: 'Failed to load site password gate state' }, 500)
  }
})

siteSettingsRoutes.put('/password-gate', ...requireManager, async (c) => {
  try {
    const body = await c.req.json()
    const validated = passwordGateSchema.parse(body)
    const user = c.get('user') as { userId?: string } | undefined
    const state = await saveSitePasswordGateState(c.env.DB, validated.enabled, user?.userId || null)
    return c.json({
      success: true,
      data: state,
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
    }
    console.error('Failed to update site password gate state:', error)
    return c.json({ success: false, error: 'Failed to update site password gate state' }, 500)
  }
})

export default siteSettingsRoutes
