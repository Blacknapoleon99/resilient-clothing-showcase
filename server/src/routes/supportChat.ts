import { Hono, type MiddlewareHandler } from 'hono'
import { Resend } from 'resend'
import { authenticate } from '../middleware/auth'
import type { AppEnv } from '../types/app'
import { getRequestMeta, logAudit } from '../utils/audit'
import { generateId } from '../utils/auth'
import {
  buildSupportDisplayName,
  buildSupportTranscript,
  buildSupportTranscriptHtml,
  decryptSupportChatText,
  encryptSupportChatText,
  isSupportStaffRole,
  normalizeSupportMessage,
  normalizeSupportSubject,
  requireSupportStaffAccess,
  type SupportThreadStatus,
} from '../utils/supportChat'
import { escapeHtml } from '../utils/text'

const MAX_OPEN_THREADS_PER_CUSTOMER = 3
const MAX_THREAD_LIST_LIMIT = 100

type ThreadRecord = {
  id: string
  customer_user_id: string
  customer_email: string
  customer_name: string | null
  subject: string
  status: SupportThreadStatus
  assigned_staff_user_id: string | null
  assigned_staff_email: string | null
  closed_at: string | null
  closed_by_user_id: string | null
  transcript_sent_at: string | null
  last_message_at: string
  created_at: string
  updated_at: string
}

type MessageRecord = {
  id: string
  sender_user_id: string | null
  sender_email: string
  sender_role: string
  sender_type: 'customer' | 'staff' | 'system'
  message_encrypted: string
  created_at: string
  first_name?: string | null
  last_name?: string | null
}

function buildThreadSummary(thread: ThreadRecord) {
  return {
    id: thread.id,
    customerUserId: thread.customer_user_id,
    customerEmail: thread.customer_email,
    customerName: thread.customer_name,
    subject: thread.subject,
    status: thread.status,
    assignedStaffUserId: thread.assigned_staff_user_id,
    assignedStaffEmail: thread.assigned_staff_email,
    closedAt: thread.closed_at,
    closedByUserId: thread.closed_by_user_id,
    transcriptSentAt: thread.transcript_sent_at,
    lastMessageAt: thread.last_message_at,
    createdAt: thread.created_at,
    updatedAt: thread.updated_at,
  }
}

async function resolveSupportInboxEmail(db: D1Database) {
  let toEmail = 'support@example.com'
  try {
    const row = await db.prepare(
      'SELECT value FROM site_content WHERE key = ?',
    ).bind('footer_links').first() as { value?: string } | null
    if (!row?.value) {
      return toEmail
    }
    const parsed = JSON.parse(row.value)
    if (parsed?.emailAddress) {
      toEmail = String(parsed.emailAddress)
    }
  } catch {}
  return toEmail
}

async function getUserDisplayProfile(db: D1Database, userId: string, email: string) {
  const row = await db.prepare(
    'SELECT first_name, last_name FROM users WHERE id = ? LIMIT 1',
  ).bind(userId).first() as { first_name?: string | null; last_name?: string | null } | null

  return buildSupportDisplayName(row?.first_name, row?.last_name, email)
}

async function getThreadById(db: D1Database, threadId: string) {
  return db.prepare(
    `SELECT id, customer_user_id, customer_email, customer_name, subject, status,
            assigned_staff_user_id, assigned_staff_email, closed_at, closed_by_user_id,
            transcript_sent_at, last_message_at, created_at, updated_at
     FROM support_chat_threads
     WHERE id = ?
     LIMIT 1`,
  ).bind(threadId).first() as Promise<ThreadRecord | null>
}

async function getThreadMessages(env: AppEnv['Bindings'], threadId: string) {
  const { results } = await env.DB.prepare(
    `SELECT m.id, m.sender_user_id, m.sender_email, m.sender_role, m.sender_type, m.message_encrypted, m.created_at,
            u.first_name, u.last_name
     FROM support_chat_messages m
     LEFT JOIN users u ON u.id = m.sender_user_id
     WHERE m.thread_id = ?
     ORDER BY m.created_at ASC, m.id ASC`,
  ).bind(threadId).all() as { results: MessageRecord[] }

  const messages = await Promise.all((results || []).map(async (message) => ({
    id: message.id,
    senderUserId: message.sender_user_id,
    senderEmail: message.sender_email,
    senderRole: message.sender_role,
    senderType: message.sender_type,
    senderDisplayName: buildSupportDisplayName(message.first_name, message.last_name, message.sender_email),
    body: await decryptSupportChatText(env, message.message_encrypted),
    createdAt: message.created_at,
  })))

  return messages
}

async function persistMessage(params: {
  env: AppEnv['Bindings']
  thread: ThreadRecord
  senderUserId: string
  senderEmail: string
  senderRole: string
  senderType: 'customer' | 'staff'
  body: string
  assignStaff?: { userId: string; email: string } | null
}) {
  const encrypted = await encryptSupportChatText(params.env, params.body)
  const messageId = generateId('support_msg')
  await params.env.DB.prepare(
    `INSERT INTO support_chat_messages (
      id, thread_id, sender_user_id, sender_email, sender_role, sender_type, message_encrypted
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    messageId,
    params.thread.id,
    params.senderUserId,
    params.senderEmail,
    params.senderRole,
    params.senderType,
    encrypted,
  ).run()

  const nextStatus = params.senderType === 'staff' ? 'waiting_for_customer' : 'waiting_for_staff'
  const nextAssignedStaff = params.assignStaff || (params.thread.assigned_staff_user_id
    ? { userId: params.thread.assigned_staff_user_id, email: params.thread.assigned_staff_email || '' }
    : null)

  await params.env.DB.prepare(
    `UPDATE support_chat_threads
     SET status = ?,
         assigned_staff_user_id = ?,
         assigned_staff_email = ?,
         last_message_at = datetime('now'),
         updated_at = datetime('now')
     WHERE id = ?`,
  ).bind(
    nextStatus,
    nextAssignedStaff?.userId || null,
    nextAssignedStaff?.email || null,
    params.thread.id,
  ).run()

  return messageId
}

async function closeThreadWithTranscript(params: {
  env: AppEnv['Bindings']
  thread: ThreadRecord
  closingUserId: string
  closingDisplayName: string
}) {
  const messages = await getThreadMessages(params.env, params.thread.id)
  const transcript = buildSupportTranscript({
    threadId: params.thread.id,
    subject: params.thread.subject,
    customerEmail: params.thread.customer_email,
    customerName: params.thread.customer_name,
    status: 'closed',
    closedAt: new Date().toISOString(),
    closedBy: params.closingDisplayName,
    messages,
  })
  const transcriptEncrypted = await encryptSupportChatText(params.env, transcript)
  const transcriptId = generateId('support_transcript')

  await params.env.DB.prepare(
    `INSERT INTO support_chat_transcripts (
      id, thread_id, transcript_encrypted, created_by_user_id
    ) VALUES (?, ?, ?, ?)
    ON CONFLICT(thread_id) DO UPDATE SET
      transcript_encrypted = excluded.transcript_encrypted,
      created_by_user_id = excluded.created_by_user_id,
      created_at = datetime('now')`,
  ).bind(
    transcriptId,
    params.thread.id,
    transcriptEncrypted,
    params.closingUserId,
  ).run()

  let transcriptEmailed = false
  try {
    const resend = new Resend(params.env.RESEND_API_KEY)
    await resend.emails.send({
      from: 'RESILIENT <noreply@example.com>',
      replyTo: 'noreply@example.com',
      to: params.thread.customer_email,
      subject: `Support chat transcript - ${params.thread.subject}`,
      text: transcript,
      html: buildSupportTranscriptHtml({
        subject: params.thread.subject,
        customerName: params.thread.customer_name,
        customerEmail: params.thread.customer_email,
        messages,
      }),
    })
    transcriptEmailed = true
  } catch (error) {
    console.error('Support transcript email failed:', error)
  }

  await params.env.DB.prepare(
    `UPDATE support_chat_threads
     SET status = 'closed',
         closed_at = datetime('now'),
         closed_by_user_id = ?,
         transcript_sent_at = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
  ).bind(
    params.closingUserId,
    transcriptEmailed ? new Date().toISOString() : null,
    params.thread.id,
  ).run()

  return {
    transcriptEmailed,
    messages,
  }
}

const requireSupportStaff: MiddlewareHandler<AppEnv> = async (c, next) => {
  const result = requireSupportStaffAccess(c.get('user'))
  if (!result.allowed) {
    return c.json({ success: false, error: result.error }, result.status)
  }

  await next()
}

export const supportChatRoutes = new Hono<AppEnv>()

supportChatRoutes.use('*', authenticate)
supportChatRoutes.use('*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'private, no-store, max-age=0, must-revalidate')
  c.header('Pragma', 'no-cache')
  c.header('Vary', 'Cookie, Authorization')
})

supportChatRoutes.post('/threads', async (c) => {
  try {
    const user = c.get('user')
    const body = await c.req.json() as { subject?: string; message?: string }
    const subject = normalizeSupportSubject(body.subject)
    const message = normalizeSupportMessage(body.message)

    if (!message) {
      return c.json({ success: false, error: 'Message is required' }, 400)
    }

    const openThreadsResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as count
       FROM support_chat_threads
       WHERE customer_user_id = ? AND status != 'closed'`,
    ).bind(user.userId).first() as { count?: number } | null

    if (Number(openThreadsResult?.count || 0) >= MAX_OPEN_THREADS_PER_CUSTOMER) {
      return c.json({ success: false, error: 'You already have open support chats. Please close one before starting another.' }, 400)
    }

    const customerName = await getUserDisplayProfile(c.env.DB, user.userId, user.email)
    const threadId = generateId('support_thread')

    await c.env.DB.prepare(
      `INSERT INTO support_chat_threads (
        id, customer_user_id, customer_email, customer_name, subject, status, last_message_at
      ) VALUES (?, ?, ?, ?, ?, 'waiting_for_staff', datetime('now'))`,
    ).bind(
      threadId,
      user.userId,
      user.email,
      customerName,
      subject,
    ).run()

    const thread = await getThreadById(c.env.DB, threadId)
    if (!thread) {
      throw new Error('Thread creation failed')
    }

    await persistMessage({
      env: c.env,
      thread,
      senderUserId: user.userId,
      senderEmail: user.email,
      senderRole: user.role,
      senderType: 'customer',
      body: message,
    })

    try {
      const resend = new Resend(c.env.RESEND_API_KEY)
      const inboxEmail = await resolveSupportInboxEmail(c.env.DB)
      await resend.emails.send({
        from: 'RESILIENT <noreply@example.com>',
        to: inboxEmail,
        replyTo: user.email,
        subject: `[Support Chat] ${subject}`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#000;color:#fff;padding:32px 20px;">
            <h2 style="margin-top:0;">New live support chat</h2>
            <p><strong>Customer:</strong> ${escapeHtml(customerName)} (${escapeHtml(user.email)})</p>
            <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
            <p style="white-space:pre-wrap;line-height:1.6;">${escapeHtml(message)}</p>
          </div>
        `,
      })
    } catch (error) {
      console.error('Support chat notification email failed:', error)
    }

    const nextThread = await getThreadById(c.env.DB, threadId)
    const messages = await getThreadMessages(c.env, threadId)

    return c.json({
      success: true,
      data: {
        thread: buildThreadSummary(nextThread as ThreadRecord),
        messages,
      },
    })
  } catch (error) {
    console.error('Create support chat thread error:', error)
    return c.json({ success: false, error: 'Failed to create support chat thread' }, 500)
  }
})

supportChatRoutes.get('/threads', async (c) => {
  try {
    const user = c.get('user')
    const { results } = await c.env.DB.prepare(
      `SELECT id, customer_user_id, customer_email, customer_name, subject, status,
              assigned_staff_user_id, assigned_staff_email, closed_at, closed_by_user_id,
              transcript_sent_at, last_message_at, created_at, updated_at
       FROM support_chat_threads
       WHERE customer_user_id = ?
       ORDER BY CASE status WHEN 'waiting_for_staff' THEN 0 WHEN 'waiting_for_customer' THEN 1 ELSE 2 END,
                last_message_at DESC
       LIMIT 25`,
    ).bind(user.userId).all() as { results: ThreadRecord[] }

    return c.json({ success: true, data: (results || []).map(buildThreadSummary) })
  } catch (error) {
    console.error('Fetch support chat threads error:', error)
    return c.json({ success: false, error: 'Failed to fetch support chat threads' }, 500)
  }
})

supportChatRoutes.get('/threads/:id', async (c) => {
  try {
    const user = c.get('user')
    const thread = await getThreadById(c.env.DB, c.req.param('id'))

    if (!thread || thread.customer_user_id !== user.userId) {
      return c.json({ success: false, error: 'Support chat not found' }, 404)
    }

    const messages = await getThreadMessages(c.env, thread.id)
    return c.json({ success: true, data: { thread: buildThreadSummary(thread), messages } })
  } catch (error) {
    console.error('Fetch support chat thread error:', error)
    return c.json({ success: false, error: 'Failed to fetch support chat thread' }, 500)
  }
})

supportChatRoutes.post('/threads/:id/messages', async (c) => {
  try {
    const user = c.get('user')
    const thread = await getThreadById(c.env.DB, c.req.param('id'))
    const body = await c.req.json() as { message?: string }
    const message = normalizeSupportMessage(body.message)

    if (!thread || thread.customer_user_id !== user.userId) {
      return c.json({ success: false, error: 'Support chat not found' }, 404)
    }
    if (thread.status === 'closed') {
      return c.json({ success: false, error: 'This support chat is already closed' }, 400)
    }
    if (!message) {
      return c.json({ success: false, error: 'Message is required' }, 400)
    }

    await persistMessage({
      env: c.env,
      thread,
      senderUserId: user.userId,
      senderEmail: user.email,
      senderRole: user.role,
      senderType: 'customer',
      body: message,
    })

    const nextThread = await getThreadById(c.env.DB, thread.id)
    const messages = await getThreadMessages(c.env, thread.id)

    return c.json({ success: true, data: { thread: buildThreadSummary(nextThread as ThreadRecord), messages } })
  } catch (error) {
    console.error('Send customer support chat message error:', error)
    return c.json({ success: false, error: 'Failed to send support chat message' }, 500)
  }
})

supportChatRoutes.post('/threads/:id/close', async (c) => {
  try {
    const user = c.get('user')
    const thread = await getThreadById(c.env.DB, c.req.param('id'))

    if (!thread || thread.customer_user_id !== user.userId) {
      return c.json({ success: false, error: 'Support chat not found' }, 404)
    }
    if (thread.status === 'closed') {
      return c.json({ success: false, error: 'This support chat is already closed' }, 400)
    }

    const closingDisplayName = await getUserDisplayProfile(c.env.DB, user.userId, user.email)
    const result = await closeThreadWithTranscript({
      env: c.env,
      thread,
      closingUserId: user.userId,
      closingDisplayName,
    })

    const nextThread = await getThreadById(c.env.DB, thread.id)
    return c.json({
      success: true,
      data: {
        thread: buildThreadSummary(nextThread as ThreadRecord),
        messages: result.messages,
        transcriptEmailed: result.transcriptEmailed,
      },
    })
  } catch (error) {
    console.error('Close customer support chat error:', error)
    return c.json({ success: false, error: 'Failed to close support chat' }, 500)
  }
})

supportChatRoutes.get('/admin/threads', requireSupportStaff, async (c) => {
  try {
    const user = c.get('user')
    const status = (c.req.query('status') || 'open').trim().toLowerCase()
    const owner = (c.req.query('owner') || 'all').trim().toLowerCase()
    const limit = Math.min(Math.max(parseInt(c.req.query('limit') || '40', 10), 1), MAX_THREAD_LIST_LIMIT)

    const conditions: string[] = []
    const params: unknown[] = []

    if (status === 'open') {
      conditions.push(`status != 'closed'`)
    } else if (status && status !== 'all') {
      conditions.push('status = ?')
      params.push(status)
    }

    if (owner === 'mine') {
      conditions.push('assigned_staff_user_id = ?')
      params.push(user.userId)
    }

    const query = `
      SELECT id, customer_user_id, customer_email, customer_name, subject, status,
             assigned_staff_user_id, assigned_staff_email, closed_at, closed_by_user_id,
             transcript_sent_at, last_message_at, created_at, updated_at
      FROM support_chat_threads
      ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY CASE status WHEN 'waiting_for_staff' THEN 0 WHEN 'waiting_for_customer' THEN 1 ELSE 2 END,
               last_message_at DESC
      LIMIT ?
    `
    params.push(limit)

    const { results } = await c.env.DB.prepare(query).bind(...params).all() as { results: ThreadRecord[] }
    const counts = await c.env.DB.prepare(
      `SELECT
         COUNT(*) as total,
         SUM(CASE WHEN status = 'waiting_for_staff' THEN 1 ELSE 0 END) as waitingForStaff,
         SUM(CASE WHEN status = 'waiting_for_customer' THEN 1 ELSE 0 END) as waitingForCustomer,
         SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed
       FROM support_chat_threads`,
    ).first() as {
      total?: number
      waitingForStaff?: number
      waitingForCustomer?: number
      closed?: number
    } | null

    return c.json({
      success: true,
      data: (results || []).map(buildThreadSummary),
      counts: {
        total: Number(counts?.total || 0),
        waitingForStaff: Number(counts?.waitingForStaff || 0),
        waitingForCustomer: Number(counts?.waitingForCustomer || 0),
        closed: Number(counts?.closed || 0),
      },
    })
  } catch (error) {
    console.error('Fetch staff support chat threads error:', error)
    return c.json({ success: false, error: 'Failed to fetch support chat inbox' }, 500)
  }
})

supportChatRoutes.get('/admin/threads/:id', requireSupportStaff, async (c) => {
  try {
    const thread = await getThreadById(c.env.DB, c.req.param('id'))
    if (!thread) {
      return c.json({ success: false, error: 'Support chat not found' }, 404)
    }

    const messages = await getThreadMessages(c.env, thread.id)
    return c.json({ success: true, data: { thread: buildThreadSummary(thread), messages } })
  } catch (error) {
    console.error('Fetch staff support chat thread error:', error)
    return c.json({ success: false, error: 'Failed to fetch support chat thread' }, 500)
  }
})

supportChatRoutes.post('/admin/threads/:id/claim', requireSupportStaff, async (c) => {
  try {
    const user = c.get('user')
    const thread = await getThreadById(c.env.DB, c.req.param('id'))
    if (!thread) {
      return c.json({ success: false, error: 'Support chat not found' }, 404)
    }

    await c.env.DB.prepare(
      `UPDATE support_chat_threads
       SET assigned_staff_user_id = ?,
           assigned_staff_email = ?,
           updated_at = datetime('now')
       WHERE id = ?`,
    ).bind(user.userId, user.email, thread.id).run()

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'support_chat.claim',
      targetType: 'support_chat_thread',
      targetId: thread.id,
      details: { subject: thread.subject },
      ...getRequestMeta(c),
    })

    const nextThread = await getThreadById(c.env.DB, thread.id)
    return c.json({ success: true, data: buildThreadSummary(nextThread as ThreadRecord) })
  } catch (error) {
    console.error('Claim support chat thread error:', error)
    return c.json({ success: false, error: 'Failed to claim support chat thread' }, 500)
  }
})

supportChatRoutes.post('/admin/threads/:id/messages', requireSupportStaff, async (c) => {
  try {
    const user = c.get('user')
    const thread = await getThreadById(c.env.DB, c.req.param('id'))
    const body = await c.req.json() as { message?: string }
    const message = normalizeSupportMessage(body.message)

    if (!thread) {
      return c.json({ success: false, error: 'Support chat not found' }, 404)
    }
    if (thread.status === 'closed') {
      return c.json({ success: false, error: 'This support chat is already closed' }, 400)
    }
    if (!message) {
      return c.json({ success: false, error: 'Message is required' }, 400)
    }

    await persistMessage({
      env: c.env,
      thread,
      senderUserId: user.userId,
      senderEmail: user.email,
      senderRole: user.role,
      senderType: 'staff',
      body: message,
      assignStaff: { userId: user.userId, email: user.email },
    })

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'support_chat.reply',
      targetType: 'support_chat_thread',
      targetId: thread.id,
      details: { subject: thread.subject },
      ...getRequestMeta(c),
    })

    const nextThread = await getThreadById(c.env.DB, thread.id)
    const messages = await getThreadMessages(c.env, thread.id)

    return c.json({ success: true, data: { thread: buildThreadSummary(nextThread as ThreadRecord), messages } })
  } catch (error) {
    console.error('Send staff support chat message error:', error)
    return c.json({ success: false, error: 'Failed to send support chat message' }, 500)
  }
})

supportChatRoutes.post('/admin/threads/:id/close', requireSupportStaff, async (c) => {
  try {
    const user = c.get('user')
    const thread = await getThreadById(c.env.DB, c.req.param('id'))

    if (!thread) {
      return c.json({ success: false, error: 'Support chat not found' }, 404)
    }
    if (thread.status === 'closed') {
      return c.json({ success: false, error: 'This support chat is already closed' }, 400)
    }

    const closingDisplayName = await getUserDisplayProfile(c.env.DB, user.userId, user.email)
    const result = await closeThreadWithTranscript({
      env: c.env,
      thread,
      closingUserId: user.userId,
      closingDisplayName,
    })

    await logAudit(c.env.DB, {
      adminId: user.userId,
      adminEmail: user.email,
      action: 'support_chat.close',
      targetType: 'support_chat_thread',
      targetId: thread.id,
      details: { subject: thread.subject, transcriptEmailed: result.transcriptEmailed },
      ...getRequestMeta(c),
    })

    const nextThread = await getThreadById(c.env.DB, thread.id)
    return c.json({
      success: true,
      data: {
        thread: buildThreadSummary(nextThread as ThreadRecord),
        messages: result.messages,
        transcriptEmailed: result.transcriptEmailed,
      },
    })
  } catch (error) {
    console.error('Close staff support chat error:', error)
    return c.json({ success: false, error: 'Failed to close support chat' }, 500)
  }
})

export default supportChatRoutes
