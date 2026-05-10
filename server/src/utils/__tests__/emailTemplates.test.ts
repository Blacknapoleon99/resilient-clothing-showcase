import { describe, expect, it } from 'vitest'
import { renderBrandedEmail, renderPlainTextEmail } from '../emailTemplates'

describe('email templates', () => {
  it('renders branded HTML with escaped content and CTA', () => {
    const html = renderBrandedEmail({
      title: 'Order <Confirmed>',
      preheader: 'Thanks <script>',
      bodyHtml: '<p>Safe body</p>',
      button: {
        label: 'Track <Package>',
        url: 'https://example.com/track/test',
      },
    })

    expect(html).toContain('RESILIENT')
    expect(html).toContain('Order &lt;Confirmed&gt;')
    expect(html).toContain('Track &lt;Package&gt;')
    expect(html).not.toContain('<script>')
  })

  it('renders plain text email fallback', () => {
    const text = renderPlainTextEmail('Reset Password', ['Open this link:', 'https://example.com'])

    expect(text).toContain('RESILIENT')
    expect(text).toContain('Reset Password')
    expect(text).toContain('https://example.com')
  })
})

