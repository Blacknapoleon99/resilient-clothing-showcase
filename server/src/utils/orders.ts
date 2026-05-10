export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'failed'
  | 'partially_refunded'
  | 'refunded'
  | 'disputed'

export type OrderItem = {
  id?: string
  productId?: string
  variantId?: string
  name?: string
  price?: number
  quantity?: number
  image?: string
  size?: string
  color?: string
}

export type StoredShippingAddress = {
  line1?: string | null
  line2?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  name?: string | null
  phone?: string | null
}

export const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'failed',
  'partially_refunded',
  'refunded',
  'disputed',
]

export function isValidOrderStatus(status: string): status is OrderStatus {
  return ORDER_STATUSES.includes(status as OrderStatus)
}

export function normalizeTrackingLookup(value: string): string {
  return value.trim().toUpperCase()
}

export function buildTrackingUrl(trackingNumber?: string | null, trackingCarrier?: string | null): string | null {
  if (!trackingNumber || !trackingCarrier) {
    return null
  }

  const encodedTrackingNumber = encodeURIComponent(trackingNumber.trim())
  const carrier = trackingCarrier.toLowerCase()
  if (carrier.includes('usps')) {
    return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodedTrackingNumber}`
  }
  if (carrier.includes('ups')) {
    return `https://www.ups.com/track?loc=en_US&tracknum=${encodedTrackingNumber}`
  }
  if (carrier.includes('fedex')) {
    return `https://www.fedex.com/fedextrack/?trknbr=${encodedTrackingNumber}`
  }
  if (carrier.includes('dhl')) {
    return `https://www.dhl.com/en/express/tracking.html?AWB=${encodedTrackingNumber}`
  }

  return null
}

export function normalizeTrackingUrl(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:') {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

export function parseOrderItems(items: string | null | undefined): OrderItem[] {
  if (!items) {
    return []
  }

  try {
    const parsed = JSON.parse(items)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function orderContainsProduct(items: string | null | undefined, productId: string): boolean {
  return parseOrderItems(items).some((item) => item.id === productId || item.productId === productId)
}

export function sanitizeCustomerName(customerName?: string | null): string | null {
  if (!customerName) {
    return null
  }

  const [firstName] = customerName.trim().split(/\s+/)
  return firstName || null
}

export function parseOrderMetadata(metadata: string | null | undefined): Record<string, unknown> | null {
  if (!metadata) {
    return null
  }

  try {
    const parsed = JSON.parse(metadata)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null
  } catch {
    return null
  }
}

export function getCustomTrackingUrl(metadata: string | null | undefined): string | null {
  const parsed = parseOrderMetadata(metadata)
  return normalizeTrackingUrl(parsed?.trackingUrl)
}

export function resolveTrackingUrl(
  trackingNumber?: string | null,
  trackingCarrier?: string | null,
  metadata?: string | null,
): string | null {
  return getCustomTrackingUrl(metadata) || buildTrackingUrl(trackingNumber, trackingCarrier)
}

export function getCustomerOrderNote(metadata: string | null | undefined): string | null {
  const parsed = parseOrderMetadata(metadata)
  const note = typeof parsed?.customerNote === 'string'
    ? parsed.customerNote
    : typeof parsed?.note === 'string'
      ? parsed.note
      : null

  const normalizedNote = note?.trim()
  return normalizedNote ? normalizedNote : null
}

export function parseStoredShippingAddress(shippingAddress: string | null | undefined): StoredShippingAddress | null {
  if (!shippingAddress) {
    return null
  }

  try {
    const parsed = JSON.parse(shippingAddress)
    const address = parsed?.address ?? parsed

    if (!address) {
      return null
    }

    return {
      line1: address.line1 || null,
      line2: address.line2 || null,
      city: address.city || null,
      state: address.state || null,
      postal_code: address.postal_code || address.postalCode || null,
      country: address.country || null,
      name: parsed?.name || address.name || null,
      phone: parsed?.phone || address.phone || null,
    }
  } catch {
    return null
  }
}

export function sanitizePublicShippingAddress(shippingAddress: string | null | undefined) {
  const parsed = parseStoredShippingAddress(shippingAddress)
  return parsed
    ? {
        city: parsed.city || null,
        state: parsed.state || null,
        country: parsed.country || null,
      }
    : null
}
