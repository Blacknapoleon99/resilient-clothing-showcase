export type SupportedDiscountType = 'percentage' | 'fixed' | 'free_shipping' | 'buy_x_get_y'

export type DiscountScopeType = 'all' | 'categories' | 'products'

export type DiscountScopeConfig = {
  type: DiscountScopeType
  categories: string[]
  productIds: string[]
}

export type BuyXGetYRuleConfig = {
  buyQuantity: number
  getQuantity: number
  getPercentOff: number
  minEligibleQuantity: number
  scope: DiscountScopeConfig
}

export type DiscountCartItem = {
  id: string
  variantId?: string
  category?: string | null
  price?: number | null
  priceCents?: number | null
  quantity: number
}

export type DiscountApplication = {
  id: string
  code: string
  type: SupportedDiscountType
  amount: number
  appliesTo: 'order' | 'shipping'
  discountAmount: number
  shippingDiscountAmount: number
  description: string
  ruleConfig?: BuyXGetYRuleConfig
  eligibleQuantity?: number
  discountedQuantity?: number
  requiredQuantity?: number
}

type DiscountLike = {
  id: string
  code: string
  type: string
  amount: number | null
  rule_config?: string | null
  ruleConfig?: unknown
}

function uniqueStrings(values: unknown): string[] {
  if (!Array.isArray(values)) {
    return []
  }

  const normalized = values
    .map((value) => typeof value === 'string' ? value.trim() : '')
    .filter(Boolean)

  return Array.from(new Set(normalized))
}

function parseRuleConfigValue(value: unknown): Record<string, unknown> | null {
  if (!value) {
    return null
  }

  if (typeof value === 'string') {
    if (!value.trim()) {
      return null
    }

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

function normalizeInteger(value: unknown) {
  const normalized = Number(value)
  return Number.isInteger(normalized) ? normalized : null
}

export function normalizeBuyXGetYRuleConfig(rawConfig: unknown, fallbackPercentOff?: number | null): BuyXGetYRuleConfig | null {
  const parsed = parseRuleConfigValue(rawConfig)
  if (!parsed) {
    return null
  }

  const buyQuantity = normalizeInteger(parsed.buyQuantity)
  const getQuantity = normalizeInteger(parsed.getQuantity)
  const getPercentOff = normalizeInteger(parsed.getPercentOff ?? fallbackPercentOff)
  const minimum = normalizeInteger(parsed.minEligibleQuantity)

  if (!buyQuantity || !getQuantity || !getPercentOff) {
    return null
  }

  const groupSize = buyQuantity + getQuantity
  const minEligibleQuantity = minimum ?? groupSize
  const rawScope = parseRuleConfigValue(parsed.scope) || {}
  const requestedScopeType = rawScope.type
  const scopeType: DiscountScopeType = requestedScopeType === 'categories' || requestedScopeType === 'products'
    ? requestedScopeType
    : 'all'

  return {
    buyQuantity,
    getQuantity,
    getPercentOff,
    minEligibleQuantity,
    scope: {
      type: scopeType,
      categories: uniqueStrings(rawScope.categories),
      productIds: uniqueStrings(rawScope.productIds),
    },
  }
}

function validateBuyXGetYRuleConfig(ruleConfig: unknown, fallbackPercentOff?: number | null) {
  const config = normalizeBuyXGetYRuleConfig(ruleConfig, fallbackPercentOff)
  if (!config) {
    return 'Buy/get promo rules must include buy quantity, get quantity, discount percent, and scope'
  }

  if (config.buyQuantity < 1 || config.buyQuantity > 100) {
    return 'Buy quantity must be between 1 and 100'
  }

  if (config.getQuantity < 1 || config.getQuantity > 100) {
    return 'Get quantity must be between 1 and 100'
  }

  if (config.getPercentOff < 1 || config.getPercentOff > 100) {
    return 'Get discount percent must be between 1 and 100'
  }

  const groupSize = config.buyQuantity + config.getQuantity
  if (config.minEligibleQuantity < groupSize) {
    return 'Minimum eligible quantity must be at least buy quantity plus get quantity'
  }

  if (config.scope.type === 'categories' && config.scope.categories.length === 0) {
    return 'Select at least one category for a category-scoped promo'
  }

  if (config.scope.type === 'products' && config.scope.productIds.length === 0) {
    return 'Select at least one product for a product-scoped promo'
  }

  return null
}

function getDiscountRuleConfig(discount: DiscountLike) {
  return discount.ruleConfig ?? discount.rule_config
}

export function isSupportedDiscountType(value: string): value is SupportedDiscountType {
  return value === 'percentage' || value === 'fixed' || value === 'free_shipping' || value === 'buy_x_get_y'
}

export function validateDiscountConfig(type: string, amount: number | null | undefined, ruleConfig?: unknown) {
  if (!isSupportedDiscountType(type)) {
    return 'Type must be percentage, fixed, free_shipping, or buy_x_get_y'
  }

  const normalizedAmount = Number(amount ?? 0)

  if (type === 'buy_x_get_y') {
    return validateBuyXGetYRuleConfig(ruleConfig, normalizedAmount)
  }

  if (type === 'percentage') {
    if (!Number.isInteger(normalizedAmount) || normalizedAmount < 1 || normalizedAmount > 100) {
      return 'Percentage discounts must be an integer between 1 and 100'
    }
    return null
  }

  if (type === 'fixed') {
    if (!Number.isInteger(normalizedAmount) || normalizedAmount < 1) {
      return 'Fixed discounts must be a positive amount in cents'
    }
    return null
  }

  if (!Number.isFinite(normalizedAmount) || normalizedAmount < 0) {
    return 'Free shipping amount must be zero or greater'
  }

  return null
}

function itemPriceCents(item: DiscountCartItem) {
  if (Number.isFinite(item.priceCents)) {
    return Math.max(0, Math.round(Number(item.priceCents)))
  }

  return Math.max(0, Math.round(Number(item.price || 0) * 100))
}

function itemMatchesScope(item: DiscountCartItem, scope: DiscountScopeConfig) {
  if (scope.type === 'all') {
    return true
  }

  if (scope.type === 'categories') {
    return Boolean(item.category && scope.categories.includes(item.category))
  }

  return scope.productIds.includes(item.id)
}

function formatBuyGetDescription(config: BuyXGetYRuleConfig) {
  const benefit = config.getPercentOff === 100 ? 'free' : `${config.getPercentOff}% off`
  return `Buy ${config.buyQuantity}, get ${config.getQuantity} ${benefit}`
}

function buildBuyXGetYApplication(
  discount: DiscountLike,
  subtotalAmount: number,
  cartItems: DiscountCartItem[],
): DiscountApplication {
  const config = normalizeBuyXGetYRuleConfig(getDiscountRuleConfig(discount), discount.amount)
  if (!config) {
    throw new Error('Invalid buy/get discount configuration')
  }

  const eligibleUnits: Array<{ priceCents: number }> = []
  for (const item of cartItems) {
    if (!itemMatchesScope(item, config.scope)) {
      continue
    }

    const quantity = Math.max(0, Math.floor(Number(item.quantity || 0)))
    const priceCents = itemPriceCents(item)
    if (quantity === 0 || priceCents <= 0) {
      continue
    }

    for (let index = 0; index < quantity; index += 1) {
      eligibleUnits.push({ priceCents })
    }
  }

  eligibleUnits.sort((left, right) => left.priceCents - right.priceCents)

  const groupSize = config.buyQuantity + config.getQuantity
  const eligibleQuantity = eligibleUnits.length
  const qualifyingGroups = eligibleQuantity >= config.minEligibleQuantity
    ? Math.floor(eligibleQuantity / groupSize)
    : 0
  const discountedQuantity = Math.min(eligibleQuantity, qualifyingGroups * config.getQuantity)
  const discountAmount = eligibleUnits
    .slice(0, discountedQuantity)
    .reduce((sum, unit) => sum + Math.round(unit.priceCents * (config.getPercentOff / 100)), 0)

  return {
    id: discount.id,
    code: discount.code,
    type: 'buy_x_get_y',
    amount: config.getPercentOff,
    appliesTo: 'order',
    discountAmount: Math.min(Math.max(discountAmount, 0), Math.max(subtotalAmount, 0)),
    shippingDiscountAmount: 0,
    description: formatBuyGetDescription(config),
    ruleConfig: config,
    eligibleQuantity,
    discountedQuantity,
    requiredQuantity: config.minEligibleQuantity,
  }
}

export function getDiscountApplicationError(application: DiscountApplication) {
  if (application.type !== 'buy_x_get_y' || application.discountAmount > 0) {
    return null
  }

  const requiredQuantity = application.requiredQuantity || 1
  return `Add at least ${requiredQuantity} qualifying item${requiredQuantity === 1 ? '' : 's'} to use ${application.code}`
}

export function buildDiscountApplication(
  discount: DiscountLike,
  subtotalAmount: number,
  shippingAmountCents = 0,
  cartItems: DiscountCartItem[] = [],
): DiscountApplication {
  if (!isSupportedDiscountType(discount.type)) {
    throw new Error('Unsupported discount type')
  }

  const normalizedAmount = Number(discount.amount ?? 0)

  if (discount.type === 'buy_x_get_y') {
    return buildBuyXGetYApplication(discount, subtotalAmount, cartItems)
  }

  if (discount.type === 'percentage') {
    const discountAmount = Math.round(subtotalAmount * (normalizedAmount / 100))
    return {
      id: discount.id,
      code: discount.code,
      type: discount.type,
      amount: normalizedAmount,
      appliesTo: 'order',
      discountAmount,
      shippingDiscountAmount: 0,
      description: `${normalizedAmount}% off`,
    }
  }

  if (discount.type === 'fixed') {
    const discountAmount = Math.min(Math.max(normalizedAmount, 0), subtotalAmount)
    return {
      id: discount.id,
      code: discount.code,
      type: discount.type,
      amount: normalizedAmount,
      appliesTo: 'order',
      discountAmount,
      shippingDiscountAmount: 0,
      description: `$${(normalizedAmount / 100).toFixed(2)} off`,
    }
  }

  return {
    id: discount.id,
    code: discount.code,
    type: discount.type,
    amount: normalizedAmount,
    appliesTo: 'shipping',
    discountAmount: 0,
    shippingDiscountAmount: Math.max(0, shippingAmountCents),
    description: 'Free shipping',
  }
}
