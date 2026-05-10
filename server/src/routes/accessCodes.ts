import { Hono } from 'hono'
import { z } from 'zod'
import { authenticate, requireRole } from '../middleware/auth'
import type { AppEnv } from '../types/app'

export const accessCodeRoutes = new Hono<AppEnv>()
const requireAccessCodeAdmin = [authenticate, requireRole('manager', 'super_admin')] as const

function logAccessCodeAdminError(route: string, error: unknown) {
    console.error('[access-codes.admin.error]', {
        route,
        message: error instanceof Error ? error.message : String(error),
    })
}

const validateSchema = z.object({
    code: z.string().min(1),
    email: z.string().email().optional()
})

const createCodeSchema = z.object({
    code: z.string().min(1),
    description: z.string().optional(),
    grantsAccessTo: z.enum(['early_access', 'exclusive_products', 'vip_pricing']).default('early_access'),
    validFrom: z.string().optional(),
    validUntil: z.string().optional(),
    maxUses: z.number().int().positive().optional()
})

// POST /access-codes/validate - Validate an access code
accessCodeRoutes.post('/validate', async (c) => {
    try {
        const body = await c.req.json()
        const { code, email } = validateSchema.parse(body)

        // Find the code
        const accessCode = await c.env.DB.prepare(
            `SELECT * FROM access_codes 
       WHERE code = ? 
       AND active = 1 
       AND (valid_from IS NULL OR datetime(valid_from) <= datetime('now'))
       AND (valid_until IS NULL OR datetime(valid_until) >= datetime('now'))`
        ).bind(code).first() as any

        if (!accessCode) {
            return c.json({
                success: false,
                error: 'Invalid or expired access code'
            }, 404)
        }

        // Check if max uses exceeded
        if (accessCode.max_uses !== null && accessCode.current_uses >= accessCode.max_uses) {
            return c.json({
                success: false,
                error: 'This access code has reached its usage limit'
            }, 400)
        }

        // If email provided, check if already used by this email
        if (email) {
            const alreadyUsed = await c.env.DB.prepare(
                'SELECT id FROM user_access_codes WHERE email = ? AND code_id = ?'
            ).bind(email, accessCode.id).first()

            if (alreadyUsed) {
                return c.json({
                    success: true,
                    valid: true,
                    alreadyUnlocked: true,
                    data: {
                        code: accessCode.code,
                        description: accessCode.description,
                        grantsAccessTo: accessCode.grants_access_to
                    }
                })
            }
        }

        return c.json({
            success: true,
            valid: true,
            data: {
                code: accessCode.code,
                description: accessCode.description,
                grantsAccessTo: accessCode.grants_access_to
            }
        })
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            return c.json({ success: false, error: 'Invalid input' }, 400)
        }
        console.error('Access code validation error:', error)
        return c.json({ success: false, error: 'Failed to validate code' }, 500)
    }
})

// POST /access-codes/unlock - Unlock access code for user
accessCodeRoutes.post('/unlock', async (c) => {
    try {
        const body = await c.req.json()
        const { code, email } = validateSchema.parse(body)

        if (!email) {
            return c.json({ success: false, error: 'Email is required to unlock access' }, 400)
        }

        // Validate the code first
        const accessCode = await c.env.DB.prepare(
            `SELECT * FROM access_codes 
       WHERE code = ? 
       AND active = 1 
       AND (valid_from IS NULL OR datetime(valid_from) <= datetime('now'))
       AND (valid_until IS NULL OR datetime(valid_until) >= datetime('now'))`
        ).bind(code).first() as any

        if (!accessCode) {
            return c.json({ success: false, error: 'Invalid or expired access code' }, 404)
        }

        // Check max uses
        if (accessCode.max_uses !== null && accessCode.current_uses >= accessCode.max_uses) {
            return c.json({ success: false, error: 'This access code has reached its usage limit' }, 400)
        }

        // Check if already unlocked
        const existingUnlock = await c.env.DB.prepare(
            'SELECT id FROM user_access_codes WHERE email = ? AND code_id = ?'
        ).bind(email, accessCode.id).first()

        if (existingUnlock) {
            return c.json({
                success: true,
                message: 'Access already unlocked!',
                alreadyUnlocked: true,
                data: {
                    code: accessCode.code,
                    description: accessCode.description,
                    grantsAccessTo: accessCode.grants_access_to
                }
            })
        }

        // Create unlock record
        const unlockId = `unlock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        await c.env.DB.prepare(
            'INSERT INTO user_access_codes (id, email, code_id) VALUES (?, ?, ?)'
        ).bind(unlockId, email, accessCode.id).run()

        // Increment usage count
        await c.env.DB.prepare(
            'UPDATE access_codes SET current_uses = current_uses + 1 WHERE id = ?'
        ).bind(accessCode.id).run()

        return c.json({
            success: true,
            message: 'Access unlocked successfully!',
            data: {
                code: accessCode.code,
                description: accessCode.description,
                grantsAccessTo: accessCode.grants_access_to,
                unlockedAt: new Date().toISOString()
            }
        })
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            return c.json({ success: false, error: 'Invalid input' }, 400)
        }
        console.error('Access code unlock error:', error)
        return c.json({ success: false, error: 'Failed to unlock access' }, 500)
    }
})

// GET /access-codes/my-access - Get caller's unlocked access
accessCodeRoutes.get('/my-access', authenticate, async (c) => {
    try {
        const user = c.get('user')
        const email = String(user?.email || '').toLowerCase().trim()
        if (!email) return c.json({ success: false, error: 'Authentication required' }, 401)

        const { results } = await c.env.DB.prepare(
            `SELECT ac.code, ac.description, ac.grants_access_to, uac.unlocked_at
       FROM user_access_codes uac
       JOIN access_codes ac ON uac.code_id = ac.id
       WHERE uac.email = ? AND ac.active = 1
       ORDER BY uac.unlocked_at DESC`
        ).bind(email).all()

        return c.json({
            success: true,
            data: results
        })
    } catch (error) {
        console.error('Failed to fetch user access:', error)
        return c.json({ success: false, error: 'Failed to fetch access' }, 500)
    }
})

// GET /access-codes/admin - Admin: List all access codes
accessCodeRoutes.get('/admin', ...requireAccessCodeAdmin, async (c) => {
    try {
        const { results } = await c.env.DB.prepare(
            'SELECT * FROM access_codes ORDER BY created_at DESC'
        ).all()

        return c.json({
            success: true,
            data: results
        })
    } catch (error) {
        logAccessCodeAdminError('list', error)
        return c.json({ success: false, error: 'Failed to fetch codes' }, 500)
    }
})

// POST /access-codes/admin - Admin: Create new access code
accessCodeRoutes.post('/admin', ...requireAccessCodeAdmin, async (c) => {
    try {
        const body = await c.req.json()
        const data = createCodeSchema.parse(body)

        const id = `code_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

        await c.env.DB.prepare(
            `INSERT INTO access_codes 
       (id, code, description, grants_access_to, valid_from, valid_until, max_uses)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).bind(
            id,
            data.code,
            data.description || null,
            data.grantsAccessTo,
            data.validFrom || null,
            data.validUntil || null,
            data.maxUses || null
        ).run()

        const created = await c.env.DB.prepare(
            'SELECT * FROM access_codes WHERE id = ?'
        ).bind(id).first()

        return c.json({
            success: true,
            message: 'Access code created successfully',
            data: created
        })
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            return c.json({ success: false, error: 'Invalid input', details: error.errors }, 400)
        }
        logAccessCodeAdminError('create', error)
        return c.json({ success: false, error: 'Failed to create code' }, 500)
    }
})

// DELETE /access-codes/admin/:id - Admin: Delete access code
accessCodeRoutes.delete('/admin/:id', ...requireAccessCodeAdmin, async (c) => {
    try {
        const id = c.req.param('id')

        await c.env.DB.prepare(
            'DELETE FROM access_codes WHERE id = ?'
        ).bind(id).run()

        return c.json({
            success: true,
            message: 'Access code deleted'
        })
    } catch (error) {
        logAccessCodeAdminError('delete', error)
        return c.json({ success: false, error: 'Failed to delete code' }, 500)
    }
})

// GET /access-codes/admin/:id/usage - Admin: Get usage stats for a code
accessCodeRoutes.get('/admin/:id/usage', ...requireAccessCodeAdmin, async (c) => {
    try {
        const id = c.req.param('id')

        const code = await c.env.DB.prepare(
            'SELECT * FROM access_codes WHERE id = ?'
        ).bind(id).first()

        if (!code) {
            return c.json({ success: false, error: 'Code not found' }, 404)
        }

        const { results: users } = await c.env.DB.prepare(
            'SELECT email, unlocked_at FROM user_access_codes WHERE code_id = ? ORDER BY unlocked_at DESC'
        ).bind(id).all()

        return c.json({
            success: true,
            data: {
                code,
                users,
                totalUses: users.length
            }
        })
    } catch (error) {
        logAccessCodeAdminError('usage', error)
        return c.json({ success: false, error: 'Failed to fetch usage' }, 500)
    }
})

export default accessCodeRoutes
