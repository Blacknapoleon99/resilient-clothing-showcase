import { describe, expect, it } from 'vitest'
import type Stripe from 'stripe'
import {
  applyClientContextToCheckoutSession,
  resolveClientRedirectTargets,
  validateMobileRedirectUrl,
} from '../mobileRedirects'

describe('mobile redirect helpers', () => {
  it('falls back to web redirects when no mobile context is supplied', () => {
    expect(resolveClientRedirectTargets('https://example.com', undefined, {
      successUrl: 'https://example.com/success',
      cancelUrl: 'https://example.com/cancel',
    })).toEqual({
      channel: 'web',
      successUrl: 'https://example.com/success',
      cancelUrl: 'https://example.com/cancel',
    })
  })

  it('accepts approved https mobile redirect urls', () => {
    expect(validateMobileRedirectUrl(
      'https://example.com/mobile/checkout-return?deep_link=exp%3A%2F%2Fexample',
      'https://example.com',
    )).toBe('https://example.com/mobile/checkout-return?deep_link=exp%3A%2F%2Fexample')
  })

  it('allows resilient preview origins for mobile redirects', () => {
    const redirects = resolveClientRedirectTargets(
      'https://example.com',
      {
        channel: 'mobile',
        successRedirectUrl: 'https://preview-123.resilient-client.pages.dev/mobile/checkout-return',
        cancelRedirectUrl: 'https://preview-123.resilient-client.pages.dev/mobile/checkout-cancel',
      },
      {
        successUrl: 'https://example.com/success',
        cancelUrl: 'https://example.com/cancel',
      },
    )

    expect(redirects).toEqual({
      channel: 'mobile',
      successUrl: 'https://preview-123.resilient-client.pages.dev/mobile/checkout-return',
      cancelUrl: 'https://preview-123.resilient-client.pages.dev/mobile/checkout-cancel',
    })
  })

  it('rejects non-https mobile redirects', () => {
    expect(() => validateMobileRedirectUrl(
      'http://example.com/mobile/checkout-return',
      'https://example.com',
    )).toThrow('Mobile redirect URLs must use HTTPS.')
  })

  it('applies mobile origin context to stripe checkout options', () => {
    const options = applyClientContextToCheckoutSession({
      mode: 'payment',
      success_url: 'https://example.com/success',
      cancel_url: 'https://example.com/cancel',
    } as Stripe.Checkout.SessionCreateParams, {
      channel: 'mobile',
      successUrl: 'https://example.com/mobile/checkout-return',
      cancelUrl: 'https://example.com/mobile/checkout-cancel',
    }) as Stripe.Checkout.SessionCreateParams & { origin_context?: string }

    expect(options.success_url).toBe('https://example.com/mobile/checkout-return')
    expect(options.cancel_url).toBe('https://example.com/mobile/checkout-cancel')
    expect(options.origin_context).toBe('mobile_app')
  })
})
