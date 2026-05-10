import type { AppBindings, AppUser } from '../types/app'
import { escapeHtml } from './text'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export const SUPPORT_STAFF_ROLES = ['manager', 'super_admin', 'admin', 'website_manager'] as const
export const SUPPORT_THREAD_STATUSES = ['waiting_for_staff', 'waiting_for_customer', 'closed'] as const

export type SupportThreadStatus = typeof SUPPORT_THREAD_STATUSES[number]
export type SupportMessageSenderType = 'customer' | 'staff' | 'system'

export type SupportTranscriptMessage = {
  body: string
  createdAt: string
  senderDisplayName: string
  senderEmail: string
  senderRole: string
  senderType: SupportMessageSenderType
}

type EncryptedPayload = {
  iv: string
  ciphertext: string
}

export function isSupportStaffRole(role: string | null | undefined) {
  return SUPPORT_STAFF_ROLES.includes((role || '').trim().toLowerCase() as (typeof SUPPORT_STAFF_ROLES)[number])
}

export function requireSupportStaffAccess(user: AppUser | null | undefined) {
  if (!user) {
    return { allowed: false, status: 401 as const, error: 'Authentication required' }
  }

  if (!isSupportStaffRole(user.role)) {
    return { allowed: false, status: 403 as const, error: 'Insufficient permissions' }
  }

  return { allowed: true as const }
}

export function normalizeSupportSubject(value: unknown) {
  const subject = typeof value === 'string' ? value.replace(/[\r\n]+/g, ' ').trim() : ''
  if (!subject) {
    return 'Support request'
  }
  return subject.slice(0, 120)
}

export function normalizeSupportMessage(value: unknown) {
  const message = typeof value === 'string' ? value.trim() : ''
  if (!message) {
    return null
  }
  return message.slice(0, 2000)
}

function getSupportEncryptionSecret(bindings: Pick<AppBindings, 'JWT_SECRET'> & Partial<Pick<AppBindings, 'CHAT_ENCRYPTION_KEY'>>) {
  return bindings.CHAT_ENCRYPTION_KEY?.trim() || bindings.JWT_SECRET.trim()
}

async function importChatKey(bindings: Pick<AppBindings, 'JWT_SECRET'> & Partial<Pick<AppBindings, 'CHAT_ENCRYPTION_KEY'>>) {
  const secret = getSupportEncryptionSecret(bindings)
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(secret))
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

function encodeBase64(bytes: Uint8Array) {
  return Buffer.from(bytes).toString('base64')
}

function decodeBase64(value: string) {
  return new Uint8Array(Buffer.from(value, 'base64'))
}

export async function encryptSupportChatText(
  bindings: Pick<AppBindings, 'JWT_SECRET'> & Partial<Pick<AppBindings, 'CHAT_ENCRYPTION_KEY'>>,
  plaintext: string,
) {
  const key = await importChatKey(bindings)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(plaintext),
  )

  const payload: EncryptedPayload = {
    iv: encodeBase64(iv),
    ciphertext: encodeBase64(new Uint8Array(encrypted)),
  }

  return JSON.stringify(payload)
}

export async function decryptSupportChatText(
  bindings: Pick<AppBindings, 'JWT_SECRET'> & Partial<Pick<AppBindings, 'CHAT_ENCRYPTION_KEY'>>,
  encryptedPayload: string,
) {
  const payload = JSON.parse(encryptedPayload) as Partial<EncryptedPayload>
  if (!payload.iv || !payload.ciphertext) {
    throw new Error('Malformed encrypted support chat payload')
  }

  const key = await importChatKey(bindings)
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decodeBase64(payload.iv) },
    key,
    decodeBase64(payload.ciphertext),
  )

  return decoder.decode(decrypted)
}

export function buildSupportDisplayName(firstName: string | null | undefined, lastName: string | null | undefined, email: string) {
  const fullName = [firstName, lastName].map((part) => part?.trim()).filter(Boolean).join(' ')
  return fullName || email
}

export function buildSupportTranscript(input: {
  threadId: string
  subject: string
  customerEmail: string
  customerName?: string | null
  status: SupportThreadStatus | string
  closedAt?: string | null
  closedBy?: string | null
  messages: SupportTranscriptMessage[]
}) {
  const header = [
    `RESILIENT Support Transcript`,
    `Thread: ${input.threadId}`,
    `Subject: ${input.subject}`,
    `Customer: ${input.customerName || input.customerEmail} <${input.customerEmail}>`,
    `Status: ${input.status}`,
    input.closedAt ? `Closed At: ${input.closedAt}` : null,
    input.closedBy ? `Closed By: ${input.closedBy}` : null,
    '',
    'Messages',
    '--------',
  ].filter(Boolean)

  const lines = input.messages.map((message) => (
    `[${message.createdAt}] ${message.senderDisplayName} (${message.senderType}/${message.senderRole}) <${message.senderEmail}>: ${message.body}`
  ))

  return [...header, ...lines].join('\n')
}

export function buildSupportTranscriptHtml(input: {
  subject: string
  customerName?: string | null
  customerEmail: string
  messages: SupportTranscriptMessage[]
}) {
  const escapedSubject = escapeHtml(input.subject)
  const escapedCustomer = escapeHtml(input.customerName || input.customerEmail)
  const escapedEmail = escapeHtml(input.customerEmail)
  const messagesHtml = input.messages.map((message) => `
    <div style="padding:16px 0;border-bottom:1px solid #262626;">
      <div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:8px;flex-wrap:wrap;">
        <strong style="color:#ffffff;">${escapeHtml(message.senderDisplayName)}</strong>
        <span style="color:#a1a1aa;font-size:12px;">${escapeHtml(message.createdAt)}</span>
      </div>
      <div style="color:#a1a1aa;font-size:12px;margin-bottom:8px;">
        ${escapeHtml(message.senderType.toUpperCase())} / ${escapeHtml(message.senderRole)}
      </div>
      <p style="margin:0;white-space:pre-wrap;line-height:1.6;color:#f5f5f5;">${escapeHtml(message.body)}</p>
    </div>
  `).join('')

  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:680px;margin:0 auto;background:#000;color:#fff;padding:32px 20px;">
      <div style="text-align:center;margin-bottom:24px;">
        <img src="https://example.com/main-logo.png" alt="RESILIENT" style="height:56px;">
      </div>
      <h1 style="font-size:24px;margin:0 0 8px;">Support Chat Transcript</h1>
      <p style="margin:0 0 4px;color:#a1a1aa;"><strong style="color:#fff;">Subject:</strong> ${escapedSubject}</p>
      <p style="margin:0 0 24px;color:#a1a1aa;"><strong style="color:#fff;">Customer:</strong> ${escapedCustomer} &lt;${escapedEmail}&gt;</p>
      <div style="background:#111;border:1px solid #262626;border-radius:20px;padding:0 20px;">
        ${messagesHtml}
      </div>
    </div>
  `
}
