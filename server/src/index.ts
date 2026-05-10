import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { csrfProtection } from './middleware/csrf'
import { authRoutes } from './routes/auth'
import { productRoutes } from './routes/products'
import { contentRoutes } from './routes/content'
import { passwordResetRoutes } from './routes/password-reset'
import { uploadRoutes } from './routes/upload'
import { heroRoutes } from './routes/hero'
import { stripeRoutes } from './routes/stripe'
import { contactRoutes } from './routes/contact'
import { checkoutRoutes, cleanupStalePendingOrders } from './routes/checkout'
import { newsletterRoutes } from './routes/newsletter'
import { orderRoutes } from './routes/orders'
import { reviewRoutes } from './routes/reviews'
import { wishlistRoutes } from './routes/wishlist'
import { cartRoutes } from './routes/cart'
import { discountRoutes } from './routes/discounts'
import { analyticsRoutes } from './routes/analytics'
import { stockNotificationRoutes } from './routes/stockNotifications'
import sitemapRoutes from './routes/sitemap'
import productFeedRoutes from './routes/productFeed'
import { returnsRoutes } from './routes/returns'
import abandonedCartRoutes, { processAbandonedCarts } from './routes/abandonedCarts'
import { shippingRoutes } from './routes/shipping'
import { twoFactorRoutes } from './routes/twoFactor'
import waitlistRoutes from './routes/waitlist'
import accessCodeRoutes from './routes/accessCodes'
import serviceRequestRoutes, { cleanupStaleServiceRequestUploads } from './routes/serviceRequests'
import { supportChatRoutes } from './routes/supportChat'
import siteSettingsRoutes from './routes/siteSettings'

type Bindings = {
  DB: D1Database
  JWT_SECRET: string
  CHAT_ENCRYPTION_KEY?: string
  FRONTEND_URL: string
  RESEND_API_KEY: string
  IMAGES: R2Bucket
  STRIPE_SECRET_KEY: string
  STRIPE_WEBHOOK_SECRET: string
  API_URL?: string
  STRIPE_TAX_ENABLED?: string
  CHECKOUT_ALLOWED_COUNTRIES?: string
}

const app = new Hono<{ Bindings: Bindings }>()

function safeOrigin(value: string | undefined | null) {
  if (!value) return null
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

function isProductionFrontend(frontendUrl: string | undefined) {
  const origin = safeOrigin(frontendUrl)
  if (!origin) return true
  return !origin.includes('localhost') && !origin.includes('127.0.0.1')
}

function resolveAllowedOrigins(frontendUrl: string | undefined) {
  const frontendOrigin = safeOrigin(frontendUrl)
  const productionOrigins = new Set<string>([
    'https://example.com',
    'https://www.example.com',
    'https://resilient-client.pages.dev',
  ])

  if (frontendOrigin) productionOrigins.add(frontendOrigin)

  const developmentOrigins = new Set<string>([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...productionOrigins,
  ])

  return {
    isProduction: isProductionFrontend(frontendUrl),
    productionOrigins,
    developmentOrigins,
  }
}

function isAllowedOrigin(origin: string | null | undefined, frontendUrl: string | undefined) {
  if (!origin) return true
  const config = resolveAllowedOrigins(frontendUrl)
  const baseline = config.isProduction ? config.productionOrigins : config.developmentOrigins

  if (baseline.has(origin)) return true
  if (!config.isProduction && origin.endsWith('.resilient-client.pages.dev')) return true
  return false
}

// CORS configuration
app.use('*', async (c, next) => {
  const origin = c.req.header('Origin')
  if (!isAllowedOrigin(origin, c.env.FRONTEND_URL)) {
    return c.json({ success: false, error: 'Origin not allowed' }, 403)
  }
  await next()
})

app.use('/*', cors({
  origin: (origin, c) => {
    if (!origin) {
      const fallback = safeOrigin(c.env.FRONTEND_URL) || 'https://example.com'
      return fallback
    }

    const config = resolveAllowedOrigins(c.env.FRONTEND_URL)
    const baseline = config.isProduction ? config.productionOrigins : config.developmentOrigins
    if (baseline.has(origin)) return origin
    if (!config.isProduction && origin.endsWith('.resilient-client.pages.dev')) return origin
    return safeOrigin(c.env.FRONTEND_URL) || 'https://example.com'
  },
  credentials: true,
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Skip-Refresh'],
}))

// Security headers
app.use('*', async (c, next) => {
  await next()
  const requestId = c.req.header('CF-Ray') || crypto.randomUUID()
  // Prevent MIME type sniffing
  c.header('X-Content-Type-Options', 'nosniff')
  // Prevent clickjacking
  c.header('X-Frame-Options', 'DENY')
  // Legacy XSS protection for older browsers
  c.header('X-XSS-Protection', '1; mode=block')
  // Control referrer information
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  // Force HTTPS (1 year)
  c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  // Disable unused browser APIs
  c.header('Permissions-Policy', 'geolocation=(), camera=(), microphone=()')
  c.header('X-Request-Id', requestId)
})

// Simple in-memory rate limiter (Map<IP, { count: number, resetTime: number }>)
const rateLimitMap = new Map<string, { count: number, resetTime: number }>()

// Endpoint-specific rate limits (more strict for sensitive endpoints)
const endpointLimits: Record<string, number> = {
  '/auth/login': 5,        // 5 login attempts per minute
  '/auth/native/login': 5,
  '/auth/register': 3,
  '/auth/native/register': 3,
  '/auth/2fa/validate': 5,
  '/auth/native/2fa/validate': 5,
  '/password-reset/forgot': 3,
  '/password-reset/verify': 12,
  '/password-reset/reset': 5,
  '/discounts/validate': 10, // 10 discount checks per minute
  '/contact': 3,           // 3 contact form submissions per minute
  '/newsletter/subscribe': 5,
  '/newsletter/unsubscribe': 5,
  '/orders/track': 20,
  '/reviews': 5,
  '/returns': 3,
  '/waitlist/join': 5,
  '/access-codes/validate': 10,
  '/access-codes/unlock': 5,
  '/checkout/create-session': 6,
  '/stripe/checkout': 3,
  '/stock-notifications/subscribe': 5,
  '/notifications/stock-subscribe': 5,
  '/service-requests/deposit-session': 3,
  '/service-requests/upload-reference': 12,
  '/service-requests/checkout': 12,
  '/support-chat': 60,
}

const endpointRateLimitMap = new Map<string, { count: number, resetTime: number }>()

app.use('*', async (c, next) => {
  // Skip rate limiting for OPTIONS (CORS preflight)
  if (c.req.method === 'OPTIONS') {
    return next()
  }

  const ip = c.req.header('CF-Connecting-IP') || 'unknown'
  const path = c.req.path
  const now = Date.now()
  const windowMs = 60 * 1000 // 1 minute

  // Check endpoint-specific limits first
  for (const [endpoint, limit] of Object.entries(endpointLimits)) {
    if (path.startsWith(endpoint)) {
      const key = `${ip}:${endpoint}`
      let record = endpointRateLimitMap.get(key)

      if (!record || now > record.resetTime) {
        record = { count: 0, resetTime: now + windowMs }
        endpointRateLimitMap.set(key, record)
      }

      record.count++

      if (record.count > limit) {
        return c.json({ error: 'Too many requests. Please try again later.' }, 429)
      }
      break
    }
  }

  // Global rate limit
  const globalLimit = 300
  let record = rateLimitMap.get(ip)

  if (!record || now > record.resetTime) {
    record = { count: 0, resetTime: now + windowMs }
    rateLimitMap.set(ip, record)
  }

  record.count++

  if (record.count > globalLimit) {
    return c.json({ error: 'Too many requests. Please try again later.' }, 429)
  }

  // Cleanup old records periodically (every 100 reqs)
  if (Math.random() < 0.01) {
    for (const [key, val] of rateLimitMap.entries()) {
      if (now > val.resetTime) rateLimitMap.delete(key)
    }
    for (const [key, val] of endpointRateLimitMap.entries()) {
      if (now > val.resetTime) endpointRateLimitMap.delete(key)
    }
  }

  await next()
})

app.use('*', csrfProtection)

// Health check
app.get('/', (c) => {
  return c.json({
    success: true,
    message: 'RESILIENT API v1.0',
    timestamp: new Date().toISOString()
  })
})

// Routes
app.route('/auth', authRoutes)
app.route('/products', productRoutes)
app.route('/content', contentRoutes)
app.route('/password-reset', passwordResetRoutes)
app.route('/upload', uploadRoutes)
app.route('/hero', heroRoutes)
app.route('/stripe', stripeRoutes)
app.route('/contact', contactRoutes)
app.route('/checkout', checkoutRoutes)
app.route('/newsletter', newsletterRoutes)
app.route('/orders', orderRoutes)
app.route('/reviews', reviewRoutes)
app.route('/wishlist', wishlistRoutes)
app.route('/cart', cartRoutes)
app.route('/discounts', discountRoutes)
app.route('/analytics', analyticsRoutes)
app.route('/notifications', stockNotificationRoutes)
app.route('/sitemap.xml', sitemapRoutes)
app.route('/feeds', productFeedRoutes)
app.route('/stock-notifications', stockNotificationRoutes)
app.route('/returns', returnsRoutes)
app.route('/abandoned-cart', abandonedCartRoutes)
app.route('/shipping', shippingRoutes)
app.route('/auth/2fa', twoFactorRoutes)
app.route('/waitlist', waitlistRoutes)
app.route('/access-codes', accessCodeRoutes)
app.route('/service-requests', serviceRequestRoutes)
app.route('/support-chat', supportChatRoutes)
app.route('/site-settings', siteSettingsRoutes)

// Serve media files from R2
app.get('/media/*', async (c) => {
  try {
    const filename = c.req.path.replace(/^\/media\//, '')
    const object = await c.env.IMAGES.get(filename)

    if (!object) {
      return c.json({ error: 'File not found' }, 404)
    }

    const headers = new Headers()
    object.writeHttpMetadata(headers)
    headers.set('etag', object.httpEtag)
    headers.set('Cache-Control', 'public, max-age=31536000')

    // Fix for missing Content-Type: fallback to extension
    const contentType = headers.get('Content-Type')
    if (!contentType || contentType === 'application/octet-stream') {
      const ext = filename.split('.').pop()?.toLowerCase()
      if (ext === 'png') headers.set('Content-Type', 'image/png')
      else if (ext === 'jpg' || ext === 'jpeg') headers.set('Content-Type', 'image/jpeg')
      else if (ext === 'webp') headers.set('Content-Type', 'image/webp')
      else if (ext === 'gif') headers.set('Content-Type', 'image/gif')
      else if (ext === 'mp4') headers.set('Content-Type', 'video/mp4')

      headers.set('X-Debug-Fix', 'applied')
    }

    return new Response(object.body, { headers })
  } catch (error) {
    console.error('Serve media error:', error)
    return c.json({ error: 'Failed to serve media' }, 500)
  }
})

// 404 handler
app.notFound((c) => {
  return c.json({ success: false, error: 'Route not found' }, 404)
})

// Error handler
app.onError((err, c) => {
  console.error('Server error:', err)
  const requestId = c.req.header('CF-Ray') || crypto.randomUUID()
  const isProduction = isProductionFrontend(c.env.FRONTEND_URL)
  return c.json({
    success: false,
    error: 'Internal server error',
    requestId,
    ...(isProduction ? {} : { message: err.message }),
  }, 500)
})

export default {
  fetch: app.fetch.bind(app),
  async scheduled(event: ScheduledEvent, env: any, ctx: ExecutionContext) {
    ctx.waitUntil(Promise.all([
      processAbandonedCarts(env),
      cleanupStalePendingOrders(env),
      cleanupStaleServiceRequestUploads(env),
    ]))
  }
}
