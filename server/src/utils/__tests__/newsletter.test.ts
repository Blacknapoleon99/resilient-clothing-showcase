import { describe, expect, it } from 'vitest'
import {
  generateNewsletterUnsubscribeToken,
  verifyNewsletterUnsubscribeToken,
} from '../newsletter'

describe('newsletter utils', () => {
  it('round-trips a signed unsubscribe token', async () => {
    const secret = 'test-secret'
    const token = await generateNewsletterUnsubscribeToken('User@Example.com', secret)
    await expect(verifyNewsletterUnsubscribeToken(token, secret)).resolves.toBe('user@example.com')
  })

  it('rejects invalid unsubscribe tokens', async () => {
    await expect(verifyNewsletterUnsubscribeToken('not-a-token', 'test-secret')).rejects.toThrow()
  })
})
