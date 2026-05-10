import { SignJWT, jwtVerify } from 'jose'
import * as bcrypt from 'bcryptjs'

export type TokenType = 'access' | 'refresh' | 'two_factor_temp'

// Hash password with bcrypt (cost factor 12)
export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 12)
}

// Verify password
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash)
}

// Generate JWT access token (15 minutes)
export async function generateAccessToken(userId: string, email: string, role: string, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const secretKey = encoder.encode(secret)

  return await new SignJWT({ userId, email, role, tokenType: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(secretKey)
}

// Generate short-lived token for 2FA step-up validation
export async function generateTwoFactorTempToken(userId: string, email: string, role: string, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const secretKey = encoder.encode(secret)

  return await new SignJWT({ userId, email, role, tokenType: 'two_factor_temp' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(secretKey)
}

// Generate refresh token (30 days)
export async function generateRefreshToken(userId: string, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const secretKey = encoder.encode(secret)

  return await new SignJWT({ userId, tokenType: 'refresh' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secretKey)
}

export function generateCsrfToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// Verify JWT token
export async function verifyToken(token: string, secret: string, expectedType: TokenType | TokenType[] = 'access'): Promise<any> {
  try {
    const encoder = new TextEncoder()
    const secretKey = encoder.encode(secret)

    const { payload } = await jwtVerify(token, secretKey)
    const tokenType = typeof payload.tokenType === 'string' ? payload.tokenType : 'access'
    const allowedTypes = Array.isArray(expectedType) ? expectedType : [expectedType]

    if (!allowedTypes.includes(tokenType as TokenType)) {
      throw new Error('Invalid token type')
    }

    return payload
  } catch (error) {
    throw new Error('Invalid or expired token')
  }
}

// Generate unique ID
export function generateId(prefix: string = ''): string {
  const timestamp = Date.now().toString(36)
  const randomBytes = new Uint8Array(10)
  crypto.getRandomValues(randomBytes)
  const randomStr = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return prefix ? `${prefix}-${timestamp}-${randomStr}` : `${timestamp}-${randomStr}`
}

// Generate professional order number: RSLNT-YYYYMMDD-XXXX
// Format: Brand prefix + Date + 4-digit sequence
// Examples: RSLNT-20260115-A7K9, RSLNT-20260115-B3M2
export function generateOrderNumber(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const date = `${year}${month}${day}`

  // Generate 4-character alphanumeric code (excludes confusing chars like 0/O, 1/I/L)
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const randomBytes = new Uint8Array(4)
  crypto.getRandomValues(randomBytes)
  let code = ''
  for (const byte of randomBytes) {
    code += chars.charAt(byte % chars.length)
  }

  return `RSLNT-${date}-${code}`
}
