export const VINTAGE_TEES_CATEGORY = 'VINTAGE_TEES'
export const VINTAGE_TEES_PATH = '/vintage-tees'
export const VINTAGE_TEES_ACCESS_EVENT = 'rslnt:vintage-tees-access'
export const VINTAGE_TEES_ACCESS_STORAGE_KEY = 'rslnt_vintage_tees_accessed_at'

const VINTAGE_TEES_ACCESS_EXPIRY_MS = 6 * 60 * 60 * 1000

type ProductLike = {
  category?: string | null
}

export function isVintageTeesProduct(product: ProductLike | null | undefined) {
  return product?.category === VINTAGE_TEES_CATEGORY
}

export function hasValidVintageTeesAccess() {
  try {
    const timestamp = sessionStorage.getItem(VINTAGE_TEES_ACCESS_STORAGE_KEY)
    if (!timestamp) return false

    const accessedAt = Number.parseInt(timestamp, 10)
    if (!Number.isFinite(accessedAt)) return false

    return Date.now() - accessedAt < VINTAGE_TEES_ACCESS_EXPIRY_MS
  } catch {
    return false
  }
}

export function grantVintageTeesAccess() {
  try {
    sessionStorage.setItem(VINTAGE_TEES_ACCESS_STORAGE_KEY, Date.now().toString())
    window.dispatchEvent(new Event(VINTAGE_TEES_ACCESS_EVENT))
  } catch {
    // Storage can be unavailable in constrained browsers; the route guard will fail closed.
  }
}
