import { isVintageTeesProduct } from './vintageTees'

const SITE_URL = 'https://example.com'
const SITE_NAME = 'RESILIENT'
const DEFAULT_IMAGE = `${SITE_URL}/main-logo.png`
const DEFAULT_DESCRIPTION = 'Premium streetwear essentials, limited drops, and graphic apparel built around resilience.'

function applyTemplate(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce((result, [key, value]) => {
    return result.replace(new RegExp(`\\{${key}\\}`, 'g'), value)
  }, template)
}

export const SEO_PAGE_LABELS = {
  home: 'Home',
  collection: 'Collection',
  about: 'About',
  faq: 'FAQ',
  shipping: 'Shipping',
  returns: 'Returns',
  creativeServices: 'Creative Services',
  graphicsPortfolio: 'Graphics Portfolio',
  tracking: 'Track Order',
  privacy: 'Privacy Policy',
  terms: 'Terms Of Service',
} as const

export type SeoPageKey = keyof typeof SEO_PAGE_LABELS

export type SeoPageSettings = {
  title: string
  description: string
  path: string
  image?: string
  noIndex?: boolean
  sitemapPriority?: string
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
}

export type SeoProductOverride = {
  productId: string
  title?: string
  description?: string
  image?: string
  imageAlt?: string
  noIndex?: boolean
}

export type SeoSettings = {
  siteName: string
  titleSuffix: string
  defaultImage: string
  defaultDescription: string
  productTitleTemplate: string
  productDescriptionTemplate: string
  pages: Record<SeoPageKey, SeoPageSettings>
  productOverrides: SeoProductOverride[]
  updatedAt?: string
}

export const DEFAULT_SEO_SETTINGS: SeoSettings = {
  siteName: SITE_NAME,
  titleSuffix: 'RESILIENT',
  defaultImage: DEFAULT_IMAGE,
  defaultDescription: DEFAULT_DESCRIPTION,
  productTitleTemplate: '{productName} - RESILIENT',
  productDescriptionTemplate: '{productName} by RESILIENT. {description}',
  pages: {
    home: {
      title: 'RESILIENT (RSLNT) - Premium Streetwear',
      description: DEFAULT_DESCRIPTION,
      path: '/',
      sitemapPriority: '1.0',
      changefreq: 'daily',
    },
    collection: {
      title: 'Shop RESILIENT Streetwear',
      description: 'Shop RESILIENT premium streetwear essentials, limited graphic apparel, and new drops.',
      path: '/collection',
      sitemapPriority: '0.9',
      changefreq: 'daily',
    },
    about: {
      title: 'About RESILIENT',
      description: 'Learn about RESILIENT, the story behind RSLNT, and the mindset behind every release.',
      path: '/about',
      sitemapPriority: '0.7',
      changefreq: 'monthly',
    },
    faq: {
      title: 'RESILIENT FAQ - Sizing, Orders, Drops, And Support',
      description: 'Answers to common RESILIENT questions about sizing, drops, checkout, order tracking, shipping, returns, and customer support.',
      path: '/faq',
      sitemapPriority: '0.6',
      changefreq: 'monthly',
    },
    shipping: {
      title: 'RESILIENT Shipping Information',
      description: 'Learn how RESILIENT shipping works, including checkout rates, delivery windows, supported destinations, and package tracking.',
      path: '/shipping',
      sitemapPriority: '0.6',
      changefreq: 'monthly',
    },
    returns: {
      title: 'RESILIENT Returns And Exchanges',
      description: 'Review the RESILIENT return policy for unworn items, return windows, refund handling, and how to start a return request.',
      path: '/returns',
      sitemapPriority: '0.6',
      changefreq: 'monthly',
    },
    creativeServices: {
      title: 'Creative Services By RESILIENT',
      description: 'Request RESILIENT creative services for websites, graphics, launch visuals, and digital brand assets.',
      path: '/creative-services',
      sitemapPriority: '0.6',
      changefreq: 'monthly',
    },
    graphicsPortfolio: {
      title: 'RESILIENT Graphics Portfolio',
      description: 'Explore RESILIENT graphics, web design, and creative direction portfolio work.',
      path: '/graphics-portfolio',
      sitemapPriority: '0.4',
      changefreq: 'monthly',
    },
    tracking: {
      title: 'Track Your RESILIENT Order',
      description: 'Track your RESILIENT order status and package updates by order number or tracking number.',
      path: '/track',
      sitemapPriority: '0.5',
      changefreq: 'monthly',
    },
    privacy: {
      title: 'Privacy Policy',
      description: 'Read the RESILIENT privacy policy for customer data, account, and order information.',
      path: '/privacy',
      sitemapPriority: '0.3',
      changefreq: 'yearly',
    },
    terms: {
      title: 'Terms Of Service',
      description: 'Read the RESILIENT terms of service for orders, returns, accounts, and website use.',
      path: '/terms',
      sitemapPriority: '0.3',
      changefreq: 'yearly',
    },
  },
  productOverrides: [],
}

type SeoConfig = {
  title: string
  description?: string
  path?: string
  image?: string | null
  type?: 'website' | 'product'
  noIndex?: boolean
  jsonLd?: Record<string, unknown>
}

type ProductReviewInput = {
  averageRating?: string | number | null
  totalReviews?: number | null
  reviews?: Array<{
    rating: number
    comment?: string
    authorName?: string
    createdAt?: string
  }>
}

function mergeSeoSettings(value: unknown): SeoSettings {
  const input = value && typeof value === 'object' ? value as Partial<SeoSettings> : {}
  return {
    ...DEFAULT_SEO_SETTINGS,
    ...input,
    pages: {
      ...DEFAULT_SEO_SETTINGS.pages,
      ...(input.pages || {}),
    },
    productOverrides: Array.isArray(input.productOverrides) ? input.productOverrides : [],
  }
}

export async function loadSeoSettings(apiBase: string): Promise<SeoSettings> {
  try {
    const response = await fetch(`${apiBase.replace(/\/$/, '')}/content/seo_settings`, {
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return DEFAULT_SEO_SETTINGS
    const payload = await response.json()
    const raw = payload?.data?.value
    if (!raw) return DEFAULT_SEO_SETTINGS
    return mergeSeoSettings(JSON.parse(raw))
  } catch {
    return DEFAULT_SEO_SETTINGS
  }
}

export function normalizeSeoSettings(settings: Partial<SeoSettings>): SeoSettings {
  return mergeSeoSettings(settings)
}

export function buildPageSeo(settings: SeoSettings, pageKey: SeoPageKey, fallbackPath?: string): SeoConfig {
  const page = settings.pages[pageKey] || DEFAULT_SEO_SETTINGS.pages[pageKey]
  return {
    title: page.title,
    description: page.description || settings.defaultDescription,
    path: page.path || fallbackPath || '/',
    image: page.image || settings.defaultImage,
    type: 'website',
    noIndex: Boolean(page.noIndex),
  }
}

export function buildProductSeo(settings: SeoSettings, product: {
  id: string
  name: string
  description?: string
  price: number
  stockQuantity: number
  frontImage?: string
  images?: string[]
  category?: string
}, reviewData?: ProductReviewInput): SeoConfig {
  const override = settings.productOverrides.find((item) => item.productId === product.id)
  const image = override?.image || product.frontImage || product.images?.[0] || settings.defaultImage
  const description = override?.description
    || applyTemplate(settings.productDescriptionTemplate, {
      productName: product.name,
      description: product.description || settings.defaultDescription,
    })
  const title = override?.title
    || applyTemplate(settings.productTitleTemplate, { productName: product.name })
  const isLaunchUnsafe = isLikelyTestProduct(product) || isVintageTeesProduct(product)

  const hasApprovedReviews = Number(reviewData?.totalReviews || 0) > 0 && reviewData?.averageRating
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description,
    image: image ? [image] : undefined,
    brand: {
      '@type': 'Brand',
      name: settings.siteName || SITE_NAME,
    },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/product/${product.id}`,
      priceCurrency: 'USD',
      price: product.price,
      availability: product.stockQuantity > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  }

  if (hasApprovedReviews) {
    jsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: String(reviewData?.averageRating),
      reviewCount: Number(reviewData?.totalReviews || 0),
    }

    const approvedReviews = (reviewData?.reviews || [])
      .filter((review) => review.rating >= 1 && review.rating <= 5)
      .slice(0, 10)

    if (approvedReviews.length > 0) {
      jsonLd.review = approvedReviews.map((review) => ({
        '@type': 'Review',
        reviewRating: {
          '@type': 'Rating',
          ratingValue: review.rating,
          bestRating: 5,
          worstRating: 1,
        },
        author: {
          '@type': 'Person',
          name: review.authorName || 'Verified customer',
        },
        datePublished: review.createdAt,
        reviewBody: review.comment || undefined,
      }))
    }
  }

  return {
    title,
    description,
    path: `/product/${product.id}`,
    image,
    type: 'product',
    noIndex: Boolean(override?.noIndex) || isLaunchUnsafe,
    jsonLd,
  }
}

export function isLikelyTestProduct(product: { name?: string; price?: number; category?: string | null }) {
  const name = product.name || ''
  const price = Number(product.price || 0)
  return /\btest\b/i.test(name) || (price > 0 && price < 1)
}

export function getProductImageAlt(settings: SeoSettings, product: { id: string; name: string; category?: string }) {
  const override = settings.productOverrides.find((item) => item.productId === product.id)
  const fallback = `${product.name}${product.category ? ` ${product.category}` : ''} product image by ${settings.siteName || SITE_NAME}`
  return override?.imageAlt?.trim() || fallback
}

function absoluteUrl(path = '/') {
  if (path.startsWith('http')) return path
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

function setMeta(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function setCanonical(url: string) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', 'canonical')
    document.head.appendChild(element)
  }
  element.setAttribute('href', url)
}

function setJsonLd(jsonLd?: Record<string, unknown>) {
  const id = 'rslnt-json-ld'
  const existing = document.getElementById(id)
  if (!jsonLd) {
    existing?.remove()
    return
  }

  const element = existing || document.createElement('script')
  element.id = id
  element.setAttribute('type', 'application/ld+json')
  element.textContent = JSON.stringify(jsonLd)
  if (!existing) document.head.appendChild(element)
}

export function applySeo(config: SeoConfig) {
  const title = config.title
  const description = config.description || DEFAULT_DESCRIPTION
  const url = absoluteUrl(config.path || window.location.pathname)
  const image = config.image || DEFAULT_IMAGE

  document.title = title
  setMeta('meta[name="description"]', 'name', 'description', description)
  setMeta('meta[name="robots"]', 'name', 'robots', config.noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large')
  setMeta('meta[property="og:site_name"]', 'property', 'og:site_name', SITE_NAME)
  setMeta('meta[property="og:type"]', 'property', 'og:type', config.type || 'website')
  setMeta('meta[property="og:title"]', 'property', 'og:title', title)
  setMeta('meta[property="og:description"]', 'property', 'og:description', description)
  setMeta('meta[property="og:url"]', 'property', 'og:url', url)
  setMeta('meta[property="og:image"]', 'property', 'og:image', image)
  setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image')
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title)
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description)
  setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', image)
  setCanonical(url)
  setJsonLd(config.jsonLd)
}
