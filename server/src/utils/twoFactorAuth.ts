import { verifyToken } from './auth'

export function generateSecret(length = 20): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const array = new Uint8Array(length)
  crypto.getRandomValues(array)
  return Array.from(array, (byte) => chars[byte % chars.length]).join('')
}

export async function generateTOTPCode(secret: string, counter: number): Promise<string> {
  const base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const char of secret.toUpperCase()) {
    const value = base32Chars.indexOf(char)
    if (value === -1) continue
    bits += value.toString(2).padStart(5, '0')
  }

  const bytes = new Uint8Array(Math.floor(bits.length / 8))
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = parseInt(bits.slice(index * 8, (index + 1) * 8), 2)
  }

  const counterBuffer = new ArrayBuffer(8)
  const counterView = new DataView(counterBuffer)
  counterView.setUint32(4, counter, false)

  const key = await crypto.subtle.importKey(
    'raw',
    bytes,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, counterBuffer)
  const hmac = new Uint8Array(signature)

  const offset = hmac[hmac.length - 1] & 0x0f
  const binary = ((hmac[offset] & 0x7f) << 24)
    | ((hmac[offset + 1] & 0xff) << 16)
    | ((hmac[offset + 2] & 0xff) << 8)
    | (hmac[offset + 3] & 0xff)

  return (binary % 1000000).toString().padStart(6, '0')
}

export async function verifyTOTP(secret: string, code: string, window = 1): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000 / 30)

  for (let offset = -window; offset <= window; offset += 1) {
    const expectedCode = await generateTOTPCode(secret, now + offset)
    if (expectedCode === code) {
      return true
    }
  }

  return false
}

export class TwoFactorValidationError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function validateTwoFactorLoginRequest(
  db: D1Database,
  jwtSecret: string,
  tempToken: string,
  code: string,
) {
  let payload: { userId: string }

  try {
    payload = await verifyToken(tempToken, jwtSecret, 'two_factor_temp') as { userId: string }
  } catch {
    throw new TwoFactorValidationError('Invalid or expired token', 401)
  }

  const user = await db.prepare(
    `SELECT id, email, role, first_name, last_name, phone, birth_date, gender, sms_opt_in,
            last_login_at, totp_secret, totp_enabled
     FROM users
     WHERE id = ? AND deleted_at IS NULL`
  ).bind(payload.userId).first() as any

  if (!user || !user.totp_enabled || !user.totp_secret) {
    throw new TwoFactorValidationError('Invalid request', 400)
  }

  const isValid = await verifyTOTP(user.totp_secret, code)
  if (!isValid) {
    throw new TwoFactorValidationError('Invalid 2FA code', 401)
  }

  return user
}
