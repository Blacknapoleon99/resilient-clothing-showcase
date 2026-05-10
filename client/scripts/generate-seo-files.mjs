import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const SITE_URL = 'https://example.com'
const API_URL = process.env.VITE_API_URL || 'http://localhost:8787'
const VINTAGE_TEES_CATEGORY = 'VINTAGE_TEES'
const publicDir = path.resolve('public')
const defaultPages = {
  home: { path: '/', priority: '1.0', changefreq: 'daily' },
  collection: { path: '/collection', priority: '0.9', changefreq: 'daily' },
  about: { path: '/about', priority: '0.7', changefreq: 'monthly' },
  faq: { path: '/faq', priority: '0.6', changefreq: 'monthly' },
  shipping: { path: '/shipping', priority: '0.6', changefreq: 'monthly' },
  returns: { path: '/returns', priority: '0.6', changefreq: 'monthly' },
  creativeServices: { path: '/creative-services', priority: '0.6', changefreq: 'monthly' },
  tracking: { path: '/track', priority: '0.5', changefreq: 'monthly' },
  graphicsPortfolio: { path: '/graphics-portfolio', priority: '0.4', changefreq: 'monthly' },
  privacy: { path: '/privacy', priority: '0.3', changefreq: 'yearly' },
  terms: { path: '/terms', priority: '0.3', changefreq: 'yearly' },
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function stripMarkup(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function truncate(value, maxLength) {
  const text = stripMarkup(value)
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength - 1).trim()}...`
}

function absoluteUrl(value) {
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  return `${SITE_URL}${String(value).startsWith('/') ? value : `/${value}`}`
}

function applyTemplate(template, values) {
  return Object.entries(values).reduce((result, [key, value]) => {
    return result.replace(new RegExp(`\\{${key}\\}`, 'g'), value)
  }, template)
}

function getSeoDefaults(seoSettings) {
  return {
    siteName: seoSettings?.siteName || 'RESILIENT',
    productTitleTemplate: seoSettings?.productTitleTemplate || '{productName} - RESILIENT',
    productDescriptionTemplate: seoSettings?.productDescriptionTemplate || '{productName} by RESILIENT. {description}',
    defaultDescription: seoSettings?.defaultDescription || 'Premium streetwear essentials, limited drops, and graphic apparel built around resilience.',
    defaultImage: seoSettings?.defaultImage || `${SITE_URL}/main-logo.png`,
    productOverrides: Array.isArray(seoSettings?.productOverrides) ? seoSettings.productOverrides : [],
  }
}

function isLikelyTestProduct(product) {
  const name = product?.name || ''
  const price = Number(product?.price || 0)
  return /\btest\b/i.test(name) || (price > 0 && price < 1)
}

function isHiddenVintageProduct(product) {
  return product?.category === VINTAGE_TEES_CATEGORY
}

async function fetchProducts() {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`${API_URL.replace(/\/$/, '')}/products`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) {
      throw new Error(`Product API returned ${response.status}`)
    }
    const payload = await response.json()
    return Array.isArray(payload?.data) ? payload.data : []
  } finally {
    clearTimeout(timeout)
  }
}

async function fetchSeoSettings() {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`${API_URL.replace(/\/$/, '')}/content/seo_settings`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return null
    const payload = await response.json()
    return payload?.data?.value ? JSON.parse(payload.data.value) : null
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

function buildSitemap(products, seoSettings) {
  const today = new Date().toISOString().split('T')[0]
  const pages = seoSettings?.pages || {}
  const staticPages = Object.entries(defaultPages)
    .map(([key, fallback]) => ({
      loc: pages[key]?.path || fallback.path,
      priority: pages[key]?.sitemapPriority || fallback.priority,
      changefreq: pages[key]?.changefreq || fallback.changefreq,
      noIndex: Boolean(pages[key]?.noIndex),
    }))
    .filter((page) => !page.noIndex)

  const urls = staticPages.map((page) => `  <url>
    <loc>${xmlEscape(`${SITE_URL}${page.loc === '/' ? '' : page.loc}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`)

  const overrides = Array.isArray(seoSettings?.productOverrides) ? seoSettings.productOverrides : []
  for (const product of products) {
    if (!product?.id) continue
    const override = overrides.find((item) => item.productId === product.id)
    if (override?.noIndex || isLikelyTestProduct(product) || isHiddenVintageProduct(product)) continue
    const lastmod = product.updatedAt || product.updated_at || product.createdAt || product.created_at || today
    urls.push(`  <url>
    <loc>${xmlEscape(`${SITE_URL}/product/${product.id}`)}</loc>
    <lastmod>${xmlEscape(new Date(lastmod).toISOString().split('T')[0])}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`)
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`
}

function buildGoogleProductFeed(products, seoSettings) {
  const seo = getSeoDefaults(seoSettings)
  const items = []

  for (const product of products) {
    if (!product?.id) continue
    const override = seo.productOverrides.find((item) => item.productId === product.id)
    if (override?.noIndex || isLikelyTestProduct(product) || isHiddenVintageProduct(product)) continue

    const image = absoluteUrl(override?.image || product.frontImage || product.images?.[0] || seo.defaultImage)
    if (!image) continue

    const title = truncate(
      override?.title || applyTemplate(seo.productTitleTemplate, { productName: product.name || 'RESILIENT Product' }),
      150,
    )
    const description = truncate(
      override?.description || applyTemplate(seo.productDescriptionTemplate, {
        productName: product.name || 'RESILIENT Product',
        description: product.description || seo.defaultDescription,
      }),
      5000,
    )
    const price = Number(product.price || 0)
    const stockQuantity = Number(product.stockQuantity ?? product.stock_quantity ?? 0)
    const availability = stockQuantity > 0 || product.inStock === true ? 'in_stock' : 'out_of_stock'
    const productLink = `${SITE_URL}/product/${product.id}`
    const additionalImages = [
      product.backImage,
      ...(Array.isArray(product.images) ? product.images : []),
    ]
      .map(absoluteUrl)
      .filter((url, index, urls) => url && url !== image && urls.indexOf(url) === index)
      .slice(0, 10)
    const additionalImageXml = additionalImages
      .map((url) => `      <g:additional_image_link>${xmlEscape(url)}</g:additional_image_link>`)
      .join('\n')

    items.push(`    <item>
      <g:id>${xmlEscape(product.id)}</g:id>
      <g:title>${xmlEscape(title)}</g:title>
      <g:description>${xmlEscape(description)}</g:description>
      <g:link>${xmlEscape(productLink)}</g:link>
      <g:image_link>${xmlEscape(image)}</g:image_link>
${additionalImageXml ? `${additionalImageXml}\n` : ''}      <g:availability>${availability}</g:availability>
      <g:price>${xmlEscape(`${price.toFixed(2)} USD`)}</g:price>
      <g:brand>${xmlEscape(seo.siteName)}</g:brand>
      <g:condition>new</g:condition>
      <g:identifier_exists>no</g:identifier_exists>
      <g:google_product_category>Apparel &amp; Accessories &gt; Clothing</g:google_product_category>
      <g:product_type>${xmlEscape(product.category || 'Streetwear')}</g:product_type>
      <g:adult>no</g:adult>
    </item>`)
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>RESILIENT Product Feed</title>
    <link>${SITE_URL}</link>
    <description>Product feed for RESILIENT streetwear.</description>
${items.join('\n')}
  </channel>
</rss>
`
}

function buildRobots() {
  return `User-agent: *
Allow: /

User-agent: GPTBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

Sitemap: ${SITE_URL}/sitemap.xml
`
}

async function main() {
  await mkdir(publicDir, { recursive: true })
  let products = []
  const seoSettings = await fetchSeoSettings()
  try {
    products = await fetchProducts()
  } catch (error) {
    console.warn(`[seo] Failed to fetch products for sitemap: ${error.message}`)
  }

  await writeFile(path.join(publicDir, 'sitemap.xml'), buildSitemap(products, seoSettings), 'utf8')
  await writeFile(path.join(publicDir, 'robots.txt'), buildRobots(), 'utf8')
  await writeFile(path.join(publicDir, 'google-products.xml'), buildGoogleProductFeed(products, seoSettings), 'utf8')
  console.log(`[seo] Generated sitemap.xml, robots.txt, and google-products.xml with ${products.length} products`)
}

main().catch((error) => {
  console.error('[seo] Failed to generate SEO files', error)
  process.exit(1)
})
