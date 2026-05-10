import { Hono } from 'hono'

interface Bindings {
    DB: D1Database
}

const sitemapRoutes = new Hono<{ Bindings: Bindings }>()

// GET /sitemap.xml - Generate sitemap
sitemapRoutes.get('/', async (c) => {
    try {
        const baseUrl = 'https://example.com'

        // Get all active products
        const { results: products } = await c.env.DB.prepare(
            'SELECT id, updated_at FROM products WHERE deleted_at IS NULL ORDER BY updated_at DESC'
        ).all() as any

        // Static pages
        const staticPages = [
            { loc: '', priority: '1.0', changefreq: 'daily' },
            { loc: '/collection', priority: '0.9', changefreq: 'daily' },
            { loc: '/about', priority: '0.7', changefreq: 'monthly' },
            { loc: '/privacy', priority: '0.5', changefreq: 'yearly' },
            { loc: '/terms', priority: '0.5', changefreq: 'yearly' },
        ]

        // Build XML
        let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
`
        // Add static pages
        for (const page of staticPages) {
            xml += `  <url>
    <loc>${baseUrl}${page.loc}</loc>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>
`
        }

        // Add product pages
        for (const product of products || []) {
            const lastmod = product.updated_at
                ? new Date(product.updated_at).toISOString().split('T')[0]
                : new Date().toISOString().split('T')[0]

            xml += `  <url>
    <loc>${baseUrl}/product/${product.id}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
`
        }

        xml += `</urlset>`

        return new Response(xml, {
            headers: {
                'Content-Type': 'application/xml',
                'Cache-Control': 'public, max-age=3600'
            }
        })
    } catch (error) {
        console.error('Sitemap generation error:', error)
        return c.text('Error generating sitemap', 500)
    }
})

export default sitemapRoutes
