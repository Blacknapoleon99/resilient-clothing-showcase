import { describe, expect, it } from 'vitest'
import {
  buildSupportTranscript,
  decryptSupportChatText,
  encryptSupportChatText,
  isSupportStaffRole,
  requireSupportStaffAccess,
} from '../supportChat'

describe('support chat helpers', () => {
  it('encrypts and decrypts support chat text', async () => {
    const bindings = {
      JWT_SECRET: 'jwt-secret',
      CHAT_ENCRYPTION_KEY: 'chat-secret',
    }

    const encrypted = await encryptSupportChatText(bindings, 'Hello from support')
    const decrypted = await decryptSupportChatText(bindings, encrypted)

    expect(encrypted).not.toContain('Hello from support')
    expect(decrypted).toBe('Hello from support')
  })

  it('recognizes staff roles without requiring 2FA', () => {
    expect(isSupportStaffRole('manager')).toBe(true)
    expect(isSupportStaffRole('super_admin')).toBe(true)
    expect(isSupportStaffRole('customer')).toBe(false)

    expect(requireSupportStaffAccess({
      userId: 'user_1',
      email: 'manager@example.com',
      role: 'manager',
      totpEnabled: false,
    })).toEqual({ allowed: true })

    expect(requireSupportStaffAccess({
      userId: 'user_2',
      email: 'manager@example.com',
      role: 'manager',
      totpEnabled: true,
    })).toEqual({ allowed: true })
  })

  it('builds a readable plaintext transcript', () => {
    const transcript = buildSupportTranscript({
      threadId: 'support_thread_1',
      subject: 'Order issue',
      customerEmail: 'hello@example.com',
      customerName: 'Hello Customer',
      status: 'closed',
      closedAt: '2030-01-01T00:00:00.000Z',
      closedBy: 'Support Team',
      messages: [
        {
          body: 'I need help with my order.',
          createdAt: '2030-01-01T00:00:00.000Z',
          senderDisplayName: 'Hello Customer',
          senderEmail: 'hello@example.com',
          senderRole: 'customer',
          senderType: 'customer',
        },
        {
          body: 'We are on it.',
          createdAt: '2030-01-01T00:05:00.000Z',
          senderDisplayName: 'Support Team',
          senderEmail: 'manager@example.com',
          senderRole: 'manager',
          senderType: 'staff',
        },
      ],
    })

    expect(transcript).toContain('RESILIENT Support Transcript')
    expect(transcript).toContain('Order issue')
    expect(transcript).toContain('I need help with my order.')
    expect(transcript).toContain('We are on it.')
  })
})
