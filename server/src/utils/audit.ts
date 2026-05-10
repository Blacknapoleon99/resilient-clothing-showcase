import { generateId } from './auth'

type AuditAction =
    | 'product.create' | 'product.update' | 'product.delete'
    | 'variant.update'
    | 'order.status_update' | 'order.tracking_update' | 'order.refund_create'
    | 'order.receipt_resend' | 'order.receipt_test_send'
    | 'user.role_change' | 'user.delete'
    | 'discount.create' | 'discount.delete'
    | 'return.approve' | 'return.reject' | 'return.complete'
    | 'review.approve' | 'review.delete'
    | 'newsletter.send' | 'newsletter.test_send'
    | 'shipping.create' | 'shipping.update' | 'shipping.delete'
    | 'content.update'
    | 'support_chat.claim' | 'support_chat.reply' | 'support_chat.close'

interface AuditLogParams {
    adminId: string
    adminEmail?: string
    action: AuditAction
    targetType?: string
    targetId?: string
    details?: Record<string, any>
    ipAddress?: string
    userAgent?: string
}

export async function logAudit(db: D1Database, params: AuditLogParams) {
    try {
        const id = generateId('audit')
        await db.prepare(`
      INSERT INTO audit_logs (id, admin_id, admin_email, action, target_type, target_id, details, ip_address, user_agent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
            id,
            params.adminId,
            params.adminEmail || null,
            params.action,
            params.targetType || null,
            params.targetId || null,
            params.details ? JSON.stringify(params.details) : null,
            params.ipAddress || null,
            params.userAgent || null
        ).run()
        return id
    } catch (error) {
        console.error('Audit log failed:', error)
        // Don't throw - audit logging should not break main operations
        return null
    }
}

// Helper to extract IP and User-Agent from Hono context
export function getRequestMeta(c: any) {
    return {
        ipAddress: c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown',
        userAgent: c.req.header('User-Agent') || 'unknown'
    }
}
