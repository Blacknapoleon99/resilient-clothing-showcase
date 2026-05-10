import Stripe from 'stripe'
import { z } from 'zod'

export const clientContextSchema = z.object({
  channel: z.enum(['web', 'mobile']).default('web'),
  successRedirectUrl: z.string().trim().url().optional(),
  cancelRedirectUrl: z.string().trim().url().optional(),
}).default({ channel: 'web' })

export type ClientContext = z.infer<typeof clientContextSchema>
export type RedirectTargets = {
  channel: 'web' | 'mobile'
  successUrl: string
  cancelUrl: string
}

function normalizeOrigin(value?: string | null) {
  if (!value) return null
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

function isAllowedPreviewOrigin(origin: string) {
  try {
    return new URL(origin).hostname.endsWith('.resilient-client.pages.dev')
  } catch {
    return false
  }
}

export function resolveAllowedMobileRedirectOrigins(frontendUrl?: string) {
  const allowedOrigins = new Set<string>([
    'https://example.com',
    'https://www.example.com',
    'https://resilient-client.pages.dev',
  ])

  const configuredOrigin = normalizeOrigin(frontendUrl)
  if (configuredOrigin?.startsWith('https://')) {
    allowedOrigins.add(configuredOrigin)
  }

  return allowedOrigins
}

export function validateMobileRedirectUrl(redirectUrl: string, frontendUrl?: string) {
  let parsed: URL

  try {
    parsed = new URL(redirectUrl)
  } catch {
    throw new Error('Mobile redirect URL is invalid.')
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Mobile redirect URLs must use HTTPS.')
  }

  const allowedOrigins = resolveAllowedMobileRedirectOrigins(frontendUrl)
  if (!allowedOrigins.has(parsed.origin) && !isAllowedPreviewOrigin(parsed.origin)) {
    throw new Error('Mobile redirect URL must use an approved RESILIENT web origin.')
  }

  return parsed.toString()
}

export function resolveClientRedirectTargets(
  frontendUrl: string,
  clientContext: ClientContext | undefined,
  defaults: { successUrl: string; cancelUrl: string },
): RedirectTargets {
  const resolvedContext = clientContextSchema.parse(clientContext)

  if (resolvedContext.channel !== 'mobile') {
    return {
      channel: 'web',
      successUrl: defaults.successUrl,
      cancelUrl: defaults.cancelUrl,
    }
  }

  if (!resolvedContext.successRedirectUrl || !resolvedContext.cancelRedirectUrl) {
    throw new Error('Mobile checkout requires success and cancel redirect URLs.')
  }

  return {
    channel: 'mobile',
    successUrl: validateMobileRedirectUrl(resolvedContext.successRedirectUrl, frontendUrl),
    cancelUrl: validateMobileRedirectUrl(resolvedContext.cancelRedirectUrl, frontendUrl),
  }
}

export function applyClientContextToCheckoutSession(
  sessionOptions: Stripe.Checkout.SessionCreateParams,
  redirectTargets: RedirectTargets,
) {
  sessionOptions.success_url = redirectTargets.successUrl
  sessionOptions.cancel_url = redirectTargets.cancelUrl

  if (redirectTargets.channel === 'mobile') {
    ;(sessionOptions as Stripe.Checkout.SessionCreateParams & { origin_context?: string }).origin_context = 'mobile_app'
  }

  return sessionOptions
}
