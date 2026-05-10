import { buildDiscountApplication, isSupportedDiscountType, type SupportedDiscountType } from './discounts'

export const PROMO_BANNER_CONTENT_KEY = 'promo_banner_settings'

const DEFAULT_PROMO_BANNER_SETTINGS = {
  enabled: false,
  headline: "TODAY'S LIMITED TIME OFFER",
  footerText: '',
  selectedDiscountIds: [] as string[],
  backgroundColor: '#b80000',
  textColor: '#ffffff',
  accentColor: '#ffffff',
}

export type PromoBannerSettings = typeof DEFAULT_PROMO_BANNER_SETTINGS

export type PromoBannerDiscountLike = {
  id: string
  code: string
  type: string
  amount: number | null
  active?: number | boolean | null
  max_uses?: number | null
  used_count?: number | null
  expires_at?: string | null
  rule_config?: string | null
}

export type PromoBannerDiscountLine = {
  id: string
  code: string
  type: SupportedDiscountType
  description: string
  label: string
}

export type PublicPromoBannerPayload = {
  enabled: true
  headline: string
  footerText: string
  backgroundColor: string
  textColor: string
  accentColor: string
  discounts: PromoBannerDiscountLine[]
}

function plainText(value: unknown, fallback: string, maxLength: number) {
  if (typeof value !== 'string') {
    return fallback
  }

  const normalized = value
    .split('')
    .map((char) => {
      const code = char.charCodeAt(0)
      return code < 32 || code === 127 ? ' ' : char
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
  return normalized.slice(0, maxLength) || fallback
}

function optionalPlainText(value: unknown, maxLength: number) {
  if (typeof value !== 'string') {
    return ''
  }

  return value
    .split('')
    .map((char) => {
      const code = char.charCodeAt(0)
      return code < 32 || code === 127 ? ' ' : char
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
}

function uniqueStringList(value: unknown, maxItems: number) {
  if (!Array.isArray(value)) {
    return []
  }

  const entries = value
    .map((entry) => typeof entry === 'string' ? entry.trim() : '')
    .filter(Boolean)

  return Array.from(new Set(entries)).slice(0, maxItems)
}

function hexColor(value: unknown, fallback: string) {
  if (typeof value !== 'string') {
    return fallback
  }

  const normalized = value.trim()
  return /^#[0-9a-fA-F]{6}$/.test(normalized) ? normalized : fallback
}

function parseSettingsValue(value: unknown) {
  if (!value) {
    return null
  }

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : null
    } catch {
      return null
    }
  }

  return typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

export function normalizePromoBannerSettings(value: unknown): PromoBannerSettings {
  const parsed = parseSettingsValue(value)
  if (!parsed) {
    return { ...DEFAULT_PROMO_BANNER_SETTINGS }
  }

  return {
    enabled: parsed.enabled === true,
    headline: plainText(parsed.headline, DEFAULT_PROMO_BANNER_SETTINGS.headline, 120),
    footerText: optionalPlainText(parsed.footerText, 180),
    selectedDiscountIds: uniqueStringList(parsed.selectedDiscountIds, 20),
    backgroundColor: hexColor(parsed.backgroundColor, DEFAULT_PROMO_BANNER_SETTINGS.backgroundColor),
    textColor: hexColor(parsed.textColor, DEFAULT_PROMO_BANNER_SETTINGS.textColor),
    accentColor: hexColor(parsed.accentColor, DEFAULT_PROMO_BANNER_SETTINGS.accentColor),
  }
}

export function serializePromoBannerSettings(value: unknown) {
  return JSON.stringify(normalizePromoBannerSettings(value))
}

export function isPromoBannerDiscountCurrentlyValid(discount: PromoBannerDiscountLike, now = new Date()) {
  if (!discount.active) {
    return false
  }

  if (discount.expires_at && new Date(discount.expires_at) < now) {
    return false
  }

  if (discount.max_uses && Number(discount.used_count || 0) >= discount.max_uses) {
    return false
  }

  return isSupportedDiscountType(discount.type)
}

export function buildPromoBannerDiscountLine(discount: PromoBannerDiscountLike): PromoBannerDiscountLine | null {
  if (!isSupportedDiscountType(discount.type)) {
    return null
  }

  try {
    const application = buildDiscountApplication({
      id: discount.id,
      code: discount.code,
      type: discount.type,
      amount: Number(discount.amount || 0),
      rule_config: discount.rule_config || null,
    }, 10000, 0, [])

    return {
      id: discount.id,
      code: discount.code,
      type: discount.type,
      description: application.description,
      label: `${application.description} - Use Code: ${discount.code}`,
    }
  } catch {
    return null
  }
}

export function buildPublicPromoBannerPayload(
  rawSettings: unknown,
  discounts: PromoBannerDiscountLike[],
  now = new Date(),
): PublicPromoBannerPayload | null {
  const settings = normalizePromoBannerSettings(rawSettings)
  if (!settings.enabled || settings.selectedDiscountIds.length === 0) {
    return null
  }

  const selectedIds = new Set(settings.selectedDiscountIds)
  const lines = discounts
    .filter((discount) => selectedIds.has(discount.id))
    .filter((discount) => isPromoBannerDiscountCurrentlyValid(discount, now))
    .map(buildPromoBannerDiscountLine)
    .filter((line): line is PromoBannerDiscountLine => Boolean(line))

  if (lines.length === 0) {
    return null
  }

  return {
    enabled: true,
    headline: settings.headline,
    footerText: settings.footerText,
    backgroundColor: settings.backgroundColor,
    textColor: settings.textColor,
    accentColor: settings.accentColor,
    discounts: lines,
  }
}
