import { SignJWT, jwtVerify } from 'jose'

export async function generateNewsletterUnsubscribeToken(email: string, secret: string): Promise<string> {
  const secretKey = new TextEncoder().encode(secret)

  return new SignJWT({ email: email.toLowerCase().trim(), type: 'newsletter_unsubscribe' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secretKey)
}

export async function verifyNewsletterUnsubscribeToken(token: string, secret: string): Promise<string> {
  const secretKey = new TextEncoder().encode(secret)
  const { payload } = await jwtVerify(token, secretKey)

  if (payload.type !== 'newsletter_unsubscribe' || typeof payload.email !== 'string') {
    throw new Error('Invalid unsubscribe token')
  }

  return payload.email.toLowerCase().trim()
}
