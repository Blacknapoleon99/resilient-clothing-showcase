import { SITE_BASE } from './config'
import type { Product, ShopSegmentConfig, ShopSegmentsContent } from './types'

function resolveAssetUrl(url: string) {
  if (!url) return url
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  if (url.startsWith('/')) return `${SITE_BASE}${url}`
  return `${SITE_BASE}/${url.replace(/^\.?\//, '')}`
}

function resolveProductImage(product?: Product | null) {
  return product?.frontImage || product?.backImage || product?.images?.[0] || ''
}

function pickProducts(products: Product[], parity: 0 | 1) {
  const picked = products.filter((_, index) => index % 2 === parity)
  return picked.length ? picked : products
}

function buildFallbackSegment(
  key: ShopSegmentConfig['key'],
  title: string,
  subtitle: string,
  products: Product[],
  parity: 0 | 1,
): ShopSegmentConfig {
  const pickedProducts = pickProducts(products, parity)
  const fallbackImage = resolveProductImage(pickedProducts[0]) || resolveProductImage(products[0]) || `${SITE_BASE}/logo-text.png`

  return {
    key,
    title,
    subtitle,
    imageUrl: resolveAssetUrl(fallbackImage),
    productIds: pickedProducts.slice(0, 12).map((product) => product.id),
    categoryFilters: Array.from(new Set(pickedProducts.map((product) => product.category))).slice(0, 2),
  }
}

export function getDefaultShopSegmentsContent(products: Product[]): ShopSegmentsContent {
  return {
    men: buildFallbackSegment(
      'men',
      'Shop Men',
      'Essential fits, graphic tees, and outerwear from the current collection.',
      products,
      0,
    ),
    women: buildFallbackSegment(
      'women',
      'Shop Women',
      'A curated edit of current RESILIENT releases.',
      products,
      1,
    ),
  }
}

function normalizeSegment(
  input: any,
  fallback: ShopSegmentConfig,
): ShopSegmentConfig {
  return {
    key: fallback.key,
    title: typeof input?.title === 'string' && input.title.trim() ? input.title : fallback.title,
    subtitle: typeof input?.subtitle === 'string' && input.subtitle.trim() ? input.subtitle : fallback.subtitle,
    imageUrl: typeof input?.imageUrl === 'string' && input.imageUrl.trim()
      ? resolveAssetUrl(input.imageUrl)
      : fallback.imageUrl,
    productIds: Array.isArray(input?.productIds)
      ? input.productIds.filter((value: unknown): value is string => typeof value === 'string' && value.trim().length > 0)
      : fallback.productIds,
    categoryFilters: Array.isArray(input?.categoryFilters)
      ? input.categoryFilters.filter((value: unknown): value is string => typeof value === 'string' && value.trim().length > 0)
      : fallback.categoryFilters,
  }
}

export function normalizeShopSegmentsContent(input: any, products: Product[]): ShopSegmentsContent {
  const defaults = getDefaultShopSegmentsContent(products)

  return {
    men: normalizeSegment(input?.men, defaults.men),
    women: normalizeSegment(input?.women, defaults.women),
  }
}
