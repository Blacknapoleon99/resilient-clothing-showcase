import { escapeHtml } from './text'

const BRAND_URL = 'https://example.com'
const LOGO_URL = `${BRAND_URL}/main-logo.png`
const SUPPORT_EMAIL = 'orders@example.com'

export type EmailButton = {
  label: string
  url: string
  variant?: 'solid' | 'outline'
}

type BrandedEmailOptions = {
  title: string
  preheader?: string
  eyebrow?: string
  bodyHtml: string
  footerHtml?: string
  button?: EmailButton
  logoUrl?: string
  logoHeight?: number
  logoWidth?: number
  logoMaxWidth?: number
  containerMaxWidth?: number
  titlePanelBackground?: string
  titlePanelBorderColor?: string
  titlePanelAccentColor?: string
}

export function formatEmailCurrency(amount: number) {
  return `$${amount.toFixed(2)}`
}

export function renderEmailButton(button: EmailButton) {
  const isOutline = button.variant === 'outline'
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:28px auto 0 auto;border-collapse:separate;">
      <tr>
        <td align="center" bgcolor="${isOutline ? '#050505' : '#ffffff'}" style="border:1px solid #ffffff;">
          <a href="${escapeHtml(button.url)}" style="display:inline-block;padding:15px 28px;font-size:13px;line-height:1;font-weight:800;letter-spacing:0.14em;text-decoration:none;text-transform:uppercase;background:${isOutline ? '#050505' : '#ffffff'};color:${isOutline ? '#ffffff' : '#050505'};">
            ${escapeHtml(button.label)}
          </a>
        </td>
      </tr>
    </table>
  `
}

export function renderInfoPanel(title: string, contentHtml: string) {
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;margin:22px 0;background:#161619;border:1px solid #2a2a30;">
      <tr>
        <td style="padding:18px 20px;">
          <p style="margin:0 0 10px 0;font-size:11px;line-height:1.4;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#9ca3af;">${escapeHtml(title)}</p>
          ${contentHtml}
        </td>
      </tr>
    </table>
  `
}

export function renderBrandedEmail(options: BrandedEmailOptions) {
  const logoUrl = options.logoUrl || LOGO_URL
  const logoHeight = options.logoHeight || 74
  const logoWidth = options.logoWidth
  const logoMaxWidth = options.logoMaxWidth || 220
  const containerMaxWidth = options.containerMaxWidth || 640
  const logoSizeStyle = logoWidth
    ? `width:${logoWidth}px;height:auto;max-width:${logoMaxWidth}px;`
    : `width:auto;height:${logoHeight}px;max-width:${logoMaxWidth}px;`
  const titlePanelBackground = options.titlePanelBackground || '#0b0b0d'
  const titlePanelBorderColor = options.titlePanelBorderColor || '#24242a'
  const titlePanelAccentColor = options.titlePanelAccentColor
  const titlePanelAccent = titlePanelAccentColor ? `
                  <tr>
                    <td style="padding:0 24px;background:${titlePanelBackground};">
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;">
                        <tr>
                          <td width="64" style="width:64px;border-top:2px solid ${titlePanelAccentColor};font-size:0;line-height:0;">&nbsp;</td>
                          <td style="font-size:0;line-height:0;">&nbsp;</td>
                          <td width="64" style="width:64px;border-top:2px solid ${titlePanelAccentColor};font-size:0;line-height:0;">&nbsp;</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
  ` : ''
  const footer = options.footerHtml || `
    <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#8b8b92;">Need help? Reply to this email or contact ${SUPPORT_EMAIL}.</p>
    <p style="margin:0;font-size:12px;line-height:1.6;color:#5f6068;">Copyright 2026 RESILIENT. All rights reserved.</p>
  `

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="dark light" />
    <meta name="supported-color-schemes" content="dark light" />
    <title>${escapeHtml(options.title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f4f5;color:#ffffff;font-family:Arial,Helvetica,sans-serif;">
    ${options.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(options.preheader)}</div>` : ''}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;background:#f4f4f5;">
      <tr>
        <td align="center" style="padding:28px 12px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:${containerMaxWidth}px;width:100%;border-collapse:collapse;background:#050505;border:1px solid #1f1f24;">
            <tr>
              <td style="padding:32px 28px 20px 28px;text-align:center;background:#050505;">
                <img src="${escapeHtml(logoUrl)}" alt="RESILIENT" style="display:block;margin:0 auto;${logoSizeStyle}" />
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 28px 28px;background:#050505;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${titlePanelBackground}" style="width:100%;border-collapse:collapse;background:${titlePanelBackground};border:1px solid ${titlePanelBorderColor};">
                  ${titlePanelAccent}
                  <tr>
                    <td style="padding:30px 24px;text-align:center;">
                      ${options.eyebrow ? `<p style="margin:0 0 12px 0;font-size:11px;line-height:1.4;font-weight:800;letter-spacing:0.22em;text-transform:uppercase;color:#a1a1aa;">${escapeHtml(options.eyebrow)}</p>` : ''}
                      <h1 style="margin:0;font-size:32px;line-height:1.1;font-weight:900;letter-spacing:0;color:#ffffff;">${escapeHtml(options.title)}</h1>
                      ${options.preheader ? `<p style="margin:14px auto 0 auto;max-width:450px;font-size:15px;line-height:1.7;color:#c6c6cc;">${escapeHtml(options.preheader)}</p>` : ''}
                      ${options.button ? renderEmailButton(options.button) : ''}
                    </td>
                  </tr>
                  ${titlePanelAccent}
                </table>
                <div style="padding:26px 0 0 0;">
                  ${options.bodyHtml}
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px 34px 28px;text-align:center;border-top:1px solid #202026;background:#050505;">
                ${footer}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function renderPlainTextEmail(title: string, lines: Array<string | null | undefined>) {
  return [
    'RESILIENT',
    title,
    '',
    ...lines.filter((line): line is string => typeof line === 'string' && line.length > 0),
    '',
    `Need help? Contact ${SUPPORT_EMAIL}.`,
  ].join('\n')
}

