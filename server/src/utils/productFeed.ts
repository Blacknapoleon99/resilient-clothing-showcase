const DEFAULT_SITE_URL = 'https://example.com'
const VINTAGE_TEES_CATEGORY = 'VINTAGE_TEES'

type ProductFeedProduct = {
  id: string
  name: string
  description?: string | null
  price: number
  category?: string | null
  stockQuantity?: number | null
  stock_quantity?: number | null
  inStock?: boolean | number | null
  frontImage?: string | null
  backImage?: string | null
  images?: string[] | null
}

type ProductFeedSettings = {
  siteName?: string
  defaultImage?: string
  defaultDescription?: string
  productTitleTemplate?: string
  productDescriptionTemplate?: string
  productOverrides?: Array<{
    productId: string
    title?: string
    description?: string
    image?: string
    noIndex?: boolean
  }>
}

function xmlEscape(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function stripMarkup(value: unknown) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function truncate(value: unknown, maxLength: number) {
  const text = stripMarkup(value)
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength - 1).trim()}...`
}

function absoluteUrl(value: string | null | undefined, siteUrl: string) {
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  return `${siteUrl}${value.startsWith('/') ? value : `/${value}`}`
}

function applyTemplate(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce((result, [key, value]) => {
    return result.replace(new RegExp(`\\{${key}\\}`, 'g'), value)
  }, template)
}

function normalizeSiteUrl(value?: string | null) {
  if (!value) return DEFAULT_SITE_URL
  try {
    return new URL(value).origin
  } catch {
    return DEFAULT_SITE_URL
  }
}

export function isLikelyTestProduct(product: { name?: string | null; price?: number | null }) {
  const name = product.name || ''
  const price = Number(product.price || 0)
  return /\btest\b/i.test(name) || (price > 0 && price < 1)
}

function isHiddenVintageProduct(product: { category?: string | null }) {
  return product.category === VINTAGE_TEES_CATEGORY
}

export function buildGoogleProductFeed(products: ProductFeedProduct[], settings: ProductFeedSettings = {}, rawSiteUrl?: string | null) {
  const siteUrl = normalizeSiteUrl(rawSiteUrl)
  const siteName = settings.siteName || 'RESILIENT'
  const defaultImage = settings.defaultImage || `${siteUrl}/main-logo.png`
  const defaultDescription = settings.defaultDescription || 'Premium streetwear essentials, limited drops, and graphic apparel built around resilience.'
  const titleTemplate = settings.productTitleTemplate || '{productName} - RESILIENT'
  const descriptionTemplate = settings.productDescriptionTemplate || '{productName} by RESILIENT. {description}'
  const overrides = Array.isArray(settings.productOverrides) ? settings.productOverrides : []

  const items = products.flatMap((product) => {
    if (!product?.id) return []
    const override = overrides.find((item) => item.productId === product.id)
    if (override?.noIndex || isLikelyTestProduct(product) || isHiddenVintageProduct(product)) return []

    const image = absoluteUrl(override?.image || product.frontImage || product.images?.[0] || defaultImage, siteUrl)
    if (!image) return []

    const title = truncate(
      override?.title || applyTemplate(titleTemplate, { productName: product.name || 'RESILIENT Product' }),
      150,
    )
    const description = truncate(
      override?.description || applyTemplate(descriptionTemplate, {
        productName: product.name || 'RESILIENT Product',
        description: product.description || defaultDescription,
      }),
      5000,
    )
    const price = Number(product.price || 0)
    const stockQuantity = Number(product.stockQuantity ?? product.stock_quantity ?? 0)
    const inStock = stockQuantity > 0 || product.inStock === true || product.inStock === 1
    const additionalImages = [
      product.backImage,
      ...(Array.isArray(product.images) ? product.images : []),
    ]
      .map((url) => absoluteUrl(url, siteUrl))
      .filter((url, index, urls) => url && url !== image && urls.indexOf(url) === index)
      .slice(0, 10)
    const additionalImageXml = additionalImages
      .map((url) => `      <g:additional_image_link>${xmlEscape(url)}</g:additional_image_link>`)
      .join('\n')

    return [`    <item>
      <g:id>${xmlEscape(product.id)}</g:id>
      <g:title>${xmlEscape(title)}</g:title>
      <g:description>${xmlEscape(description)}</g:description>
      <g:link>${xmlEscape(`${siteUrl}/product/${product.id}`)}</g:link>
      <g:image_link>${xmlEscape(image)}</g:image_link>
${additionalImageXml ? `${additionalImageXml}\n` : ''}      <g:availability>${inStock ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:price>${xmlEscape(`${price.toFixed(2)} USD`)}</g:price>
      <g:brand>${xmlEscape(siteName)}</g:brand>
      <g:condition>new</g:condition>
      <g:identifier_exists>no</g:identifier_exists>
      <g:google_product_category>Apparel &amp; Accessories &gt; Clothing</g:google_product_category>
      <g:product_type>${xmlEscape(product.category || 'Streetwear')}</g:product_type>
      <g:adult>no</g:adult>
    </item>`]
  })

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${xmlEscape(siteName)} Product Feed</title>
    <link>${xmlEscape(siteUrl)}</link>
    <description>Product feed for ${xmlEscape(siteName)} streetwear.</description>
${items.join('\n')}
  </channel>
</rss>
`
}
