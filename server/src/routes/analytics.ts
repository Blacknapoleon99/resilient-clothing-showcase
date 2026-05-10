import { Hono } from 'hono'
import { requireManager } from '../middleware/auth'
import { generateId } from '../utils/auth'
import {
    getAdminOrderSourceSummary,
    getRevenueChart,
    getRevenueStats,
    NET_REVENUE_SQL,
    REVENUE_ELIGIBLE_SQL,
} from '../utils/adminMetrics'
import type { AppEnv } from '../types/app'

export const analyticsRoutes = new Hono<AppEnv>()

const ANALYTICS_SCHEMA_TABLES = new Set([
    'abandoned_carts',
    'analytics_daily',
    'analytics_events',
    'order_items',
    'orders',
    'product_views',
    'search_queries',
    'visitors',
    'wishlists',
])

const MISSING_TABLE_PATTERN = /no such table:\s*([a-zA-Z0-9_]+)/i

function extractMissingTable(error: unknown): string | null {
    const message = error instanceof Error ? error.message : String(error)
    const match = message.match(MISSING_TABLE_PATTERN)
    return match?.[1] || null
}

function handleAnalyticsError(c: any, route: string, fallbackError: string, error: unknown) {
    const missingTable = extractMissingTable(error)

    console.error('[analytics.error]', {
        route,
        message: error instanceof Error ? error.message : String(error),
        missingTable: missingTable || undefined,
    })

    if (missingTable && ANALYTICS_SCHEMA_TABLES.has(missingTable)) {
        return c.json({
            success: false,
            error: 'Analytics data is not initialized in this environment.',
            code: 'ANALYTICS_SCHEMA_MISSING',
            missingTable,
        }, 503)
    }

    return c.json({ success: false, error: fallbackError }, 500)
}

function setPrivateAnalyticsHeaders(c: any) {
    c.header('Cache-Control', 'private, no-store, max-age=0, must-revalidate')
    c.header('Pragma', 'no-cache')
    c.header('Vary', 'Cookie, Authorization')
}

// POST /analytics/track - Track an event (public, for frontend tracking)
analyticsRoutes.post('/track', async (c) => {
    try {
        const body = await c.req.json()
        const { eventType, productId, sessionId, pagePath, referrer, metadata, visitorId } = body

        if (!eventType) {
            return c.json({ success: false, error: 'Event type required' }, 400)
        }

        const eventId = generateId('event')
        const userAgent = c.req.header('user-agent') || ''
        const ipAddress = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for')?.split(',')[0] || null

        // Detect device type from user agent
        const isMobile = /Mobile|Android|iPhone|iPad|iPod/i.test(userAgent)
        const isTablet = /iPad|Tablet/i.test(userAgent)
        const deviceType = isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop'

        // Detect browser
        let browser = 'Other'
        if (/Chrome/i.test(userAgent) && !/Edge/i.test(userAgent)) browser = 'Chrome'
        else if (/Safari/i.test(userAgent) && !/Chrome/i.test(userAgent)) browser = 'Safari'
        else if (/Firefox/i.test(userAgent)) browser = 'Firefox'
        else if (/Edge/i.test(userAgent)) browser = 'Edge'

        // Insert event with IP
        await c.env.DB.prepare(`
            INSERT INTO analytics_events (id, event_type, product_id, session_id, page_path, referrer, user_agent, metadata, ip_address)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
            eventId,
            eventType,
            productId || null,
            sessionId || null,
            pagePath || null,
            referrer || null,
            userAgent,
            metadata ? JSON.stringify(metadata) : null,
            ipAddress
        ).run()

        // Update or create visitor record
        if (visitorId || sessionId) {
            const fingerprintId = visitorId || sessionId
            const existingVisitor = await c.env.DB.prepare(
                'SELECT id, visit_count, page_view_count, cart_count FROM visitors WHERE fingerprint = ?'
            ).bind(fingerprintId).first() as any

            if (existingVisitor) {
                // Update existing visitor
                const updates: string[] = ['last_seen_at = datetime(\'now\')']
                if (eventType === 'page_view') updates.push('page_view_count = page_view_count + 1')
                if (eventType === 'add_to_cart') updates.push('cart_count = cart_count + 1')

                await c.env.DB.prepare(
                    `UPDATE visitors SET ${updates.join(', ')} WHERE fingerprint = ?`
                ).bind(fingerprintId).run()
            } else {
                // Create new visitor
                await c.env.DB.prepare(`
                    INSERT INTO visitors (id, fingerprint, ip_address, device_type, browser, page_view_count, cart_count)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `).bind(
                    generateId('visitor'),
                    fingerprintId,
                    ipAddress,
                    deviceType,
                    browser,
                    eventType === 'page_view' ? 1 : 0,
                    eventType === 'add_to_cart' ? 1 : 0
                ).run()
            }
        }

        // Track product view if it's a product page
        if (eventType === 'product_view' && productId) {
            await c.env.DB.prepare(`
                INSERT INTO product_views (id, product_id, session_id, visitor_id)
                VALUES (?, ?, ?, ?)
            `).bind(generateId('pv'), productId, sessionId, visitorId || sessionId).run()
        }

        // Update daily aggregates
        const today = new Date().toISOString().split('T')[0]
        await c.env.DB.prepare(`
            INSERT INTO analytics_daily (date, page_views, cart_additions, checkout_starts)
            VALUES (?, 
                CASE WHEN ? = 'page_view' THEN 1 ELSE 0 END,
                CASE WHEN ? = 'add_to_cart' THEN 1 ELSE 0 END,
                CASE WHEN ? = 'checkout_start' THEN 1 ELSE 0 END
            )
            ON CONFLICT(date) DO UPDATE SET
                page_views = page_views + CASE WHEN ? = 'page_view' THEN 1 ELSE 0 END,
                cart_additions = cart_additions + CASE WHEN ? = 'add_to_cart' THEN 1 ELSE 0 END,
                checkout_starts = checkout_starts + CASE WHEN ? = 'checkout_start' THEN 1 ELSE 0 END,
                updated_at = datetime('now')
        `).bind(today, eventType, eventType, eventType, eventType, eventType, eventType).run()

        return c.json({ success: true })
    } catch (error) {
        console.error('Track event error:', error)
        return c.json({ success: false, error: 'Failed to track event' }, 500)
    }
})

// GET /analytics/admin-consistency - Shared admin data source fingerprint (admin only)
analyticsRoutes.get('/admin-consistency', ...requireManager, async (c) => {
    try {
        setPrivateAnalyticsHeaders(c)
        const user = c.get('user')
        const orderSource = await getAdminOrderSourceSummary(c.env.DB)

        return c.json({
            success: true,
            data: {
                environment: c.env.ENVIRONMENT || null,
                frontendUrl: c.env.FRONTEND_URL || null,
                apiUrl: c.env.API_URL || null,
                admin: {
                    email: user.email,
                    role: user.role,
                },
                orderSource,
            },
        })
    } catch (error) {
        return handleAnalyticsError(c, 'admin-consistency', 'Failed to fetch admin consistency data', error)
    }
})

// GET /analytics/overview - Dashboard overview (admin only)
analyticsRoutes.get('/overview', ...requireManager, async (c) => {
    try {
        setPrivateAnalyticsHeaders(c)
        const user = c.get('user')
        const today = new Date().toISOString().split('T')[0]
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

        const orderSource = await getAdminOrderSourceSummary(c.env.DB)
        const todayStats = await getRevenueStats(c.env.DB, { exactDate: today })
        const weekStats = await getRevenueStats(c.env.DB, { startDate: weekAgo })
        const monthStats = await getRevenueStats(c.env.DB, { startDate: monthAgo })
        const allTimeStats = await getRevenueStats(c.env.DB)

        // Customer count
        const customerCount = await c.env.DB.prepare(`
            SELECT COUNT(DISTINCT customer_email) as customers 
            FROM orders 
            WHERE customer_email IS NOT NULL AND ${REVENUE_ELIGIBLE_SQL}
        `).first() as any

        // Low stock products
        const lowStock = await c.env.DB.prepare(`
            SELECT id, name, stock_quantity 
            FROM products 
            WHERE deleted_at IS NULL AND stock_quantity <= 5
            ORDER BY stock_quantity ASC
            LIMIT 10
        `).all()

        // Recent orders
        const recentOrders = await c.env.DB.prepare(`
            SELECT id, order_number, status, payment_status, refunded_amount_cents, total_amount, customer_email, created_at
            FROM orders
            ORDER BY created_at DESC
            LIMIT 5
        `).all()

        // Customer Lifetime Value (CLV)
        const clvData = await c.env.DB.prepare(`
            SELECT 
                AVG(customer_total) as avg_clv,
                MAX(customer_total) as max_clv
            FROM (
                SELECT customer_email, SUM(${NET_REVENUE_SQL}) as customer_total
                FROM orders
                WHERE ${REVENUE_ELIGIBLE_SQL} AND customer_email IS NOT NULL
                GROUP BY customer_email
            )
        `).first() as any

        // Conversion Rate - count events
        const conversionData = await c.env.DB.prepare(`
            SELECT 
                (SELECT COUNT(DISTINCT session_id) FROM analytics_events WHERE event_type = 'page_view') as visitors,
                (SELECT COUNT(DISTINCT session_id) FROM analytics_events WHERE event_type = 'add_to_cart') as added_to_cart,
                (SELECT COUNT(DISTINCT session_id) FROM analytics_events WHERE event_type = 'checkout_start') as started_checkout,
                (SELECT COUNT(*) FROM orders WHERE ${REVENUE_ELIGIBLE_SQL}) as completed_orders
        `).first() as any

        // Cart abandonment - carts created but not converted
        const cartData = await c.env.DB.prepare(`
            SELECT 
                COUNT(*) as carts_created,
                SUM(CASE WHEN converted_at IS NOT NULL THEN 1 ELSE 0 END) as carts_converted
            FROM abandoned_carts
            WHERE datetime(created_at) > datetime('now', '-30 days')
        `).first() as any

        // Average Session Duration
        const sessionData = await c.env.DB.prepare(`
            SELECT 
                AVG(duration) as avg_duration,
                MAX(duration) as max_duration
            FROM (
                SELECT 
                    (strftime('%s', MAX(created_at)) - strftime('%s', MIN(created_at))) as duration
                FROM analytics_events
                GROUP BY session_id
                HAVING duration > 0
            ) 
        `).first() as any

        const visitors = conversionData?.visitors || 0
        const addedToCart = conversionData?.added_to_cart || 0
        const startedCheckout = conversionData?.started_checkout || 0
        const completedOrders = allTimeStats.orders
        const cartsCreated = cartData?.carts_created || 0
        const cartsConverted = cartData?.carts_converted || 0
        const abandonmentRate = cartsCreated > 0 ? Math.round(((cartsCreated - cartsConverted) / cartsCreated) * 100) : 0
        const conversionRate = visitors > 0 ? ((completedOrders / visitors) * 100).toFixed(2) : '0.00'

        return c.json({
            success: true,
            data: {
                today: {
                    orders: todayStats.orders,
                    revenue: todayStats.revenueCents / 100,
                },
                week: {
                    orders: weekStats.orders,
                    revenue: weekStats.revenueCents / 100,
                },
                month: {
                    orders: monthStats.orders,
                    revenue: monthStats.revenueCents / 100,
                },
                allTime: {
                    orders: allTimeStats.orders,
                    revenue: allTimeStats.revenueCents / 100,
                    avgOrderValue: allTimeStats.avgOrderValueCents / 100,
                },
                customers: customerCount?.customers || 0,
                clv: {
                    average: (clvData?.avg_clv || 0) / 100,
                    highest: (clvData?.max_clv || 0) / 100,
                },
                conversionFunnel: {
                    visitors,
                    addedToCart,
                    startedCheckout,
                    completedOrders,
                    conversionRate: parseFloat(conversionRate),
                },
                cartAbandonmentRate: abandonmentRate,
                sessionDuration: {
                    average: Math.round(sessionData?.avg_duration || 0),
                    max: Math.round(sessionData?.max_duration || 0)
                },
                ordersByStatus: orderSource.orderCountsByStatus,
                lowStockProducts: lowStock.results.map((p: any) => ({
                    id: p.id,
                    name: p.name,
                    stock: p.stock_quantity,
                })),
                recentOrders: recentOrders.results.map((o: any) => ({
                    id: o.id,
                    orderNumber: o.order_number,
                    status: o.status,
                    paymentStatus: o.payment_status || null,
                    refundedAmount: Number(o.refunded_amount_cents || 0) / 100,
                    total: o.total_amount / 100,
                    email: o.customer_email,
                    createdAt: o.created_at,
                })),
            },
            meta: {
                environment: c.env.ENVIRONMENT || null,
                frontendUrl: c.env.FRONTEND_URL || null,
                apiUrl: c.env.API_URL || null,
                admin: {
                    email: user.email,
                    role: user.role,
                },
                orderSource,
            }
        })
    } catch (error) {
        return handleAnalyticsError(c, 'overview', 'Failed to fetch analytics', error)
    }
})

// GET /analytics/revenue - Revenue chart data (admin only)
analyticsRoutes.get('/revenue', ...requireManager, async (c) => {
    try {
        setPrivateAnalyticsHeaders(c)
        const days = parseInt(c.req.query('days') || '30')
        const startDate = days > 0
            ? new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
            : null
        const results = await getRevenueChart(c.env.DB, startDate)

        return c.json({
            success: true,
            data: results.map((r) => ({
                date: r.date,
                orders: r.orders,
                revenue: r.revenueCents / 100,
            }))
        })
    } catch (error) {
        return handleAnalyticsError(c, 'revenue', 'Failed to fetch revenue data', error)
    }
})

// GET /analytics/products - Product analytics (admin only)
analyticsRoutes.get('/products', ...requireManager, async (c) => {
    try {
        setPrivateAnalyticsHeaders(c)
        // Best selling products (from paid order item snapshots)
        const { results: orders } = await c.env.DB.prepare(`
            SELECT items FROM orders WHERE ${REVENUE_ELIGIBLE_SQL}
        `).all()

        // Aggregate product sales
        const productSales: Record<string, { name: string; quantity: number; revenue: number }> = {}

        for (const order of orders) {
            let items: any[] = []
            try {
                items = JSON.parse((order as any).items || '[]')
            } catch {
                items = []
            }
            for (const item of items) {
                if (!productSales[item.id]) {
                    productSales[item.id] = { name: item.name, quantity: 0, revenue: 0 }
                }
                productSales[item.id].quantity += item.quantity || 1
                productSales[item.id].revenue += (item.price || 0) * (item.quantity || 1)
            }
        }

        const topProducts = Object.entries(productSales)
            .map(([id, data]) => ({ id, ...data }))
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 10)

        // Products with no sales
        const allProductIds = Object.keys(productSales)
        const { results: unsoldProducts } = await c.env.DB.prepare(`
            SELECT id, name, stock_quantity 
            FROM products 
            WHERE deleted_at IS NULL
            ORDER BY created_at DESC
        `).all()

        const noSalesProducts = unsoldProducts
            .filter((p: any) => !allProductIds.includes(p.id))
            .slice(0, 5)

        // Most viewed products
        const { results: mostViewed } = await c.env.DB.prepare(`
            SELECT 
                pv.product_id,
                p.name,
                COUNT(*) as view_count,
                COUNT(DISTINCT pv.visitor_id) as unique_viewers
            FROM product_views pv
            LEFT JOIN products p ON p.id = pv.product_id
            GROUP BY pv.product_id
            ORDER BY view_count DESC
            LIMIT 20
        `).all()

        // High views but low sales
        const { results: highViewLowSale } = await c.env.DB.prepare(`
            SELECT 
                pv.product_id,
                p.name,
                COUNT(DISTINCT pv.id) as views,
                COALESCE(oi.order_count, 0) as orders
            FROM product_views pv
            LEFT JOIN products p ON p.id = pv.product_id
            LEFT JOIN (
                SELECT product_id, COUNT(DISTINCT order_id) as order_count
                FROM order_items
                GROUP BY product_id
            ) oi ON oi.product_id = pv.product_id
            GROUP BY pv.product_id
            HAVING views > 5 AND orders < 2
            ORDER BY views DESC
            LIMIT 10
        `).all()

        return c.json({
            success: true,
            data: {
                mostViewed: mostViewed.map((p: any) => ({
                    productId: p.product_id,
                    name: p.name || 'Unknown Product',
                    views: p.view_count,
                    uniqueViewers: p.unique_viewers,
                })),
                lowConversion: highViewLowSale.map((p: any) => ({
                    productId: p.product_id,
                    name: p.name || 'Unknown Product',
                    views: p.views,
                    orders: p.orders,
                })),
                topProducts: topProducts.map((p) => ({
                    id: p.id,
                    name: p.name,
                    quantity: p.quantity,
                    revenue: p.revenue,
                })),
                noSalesProducts: noSalesProducts.map((p: any) => ({
                    id: p.id,
                    name: p.name,
                    stock: p.stock_quantity,
                })),
            }
        })
    } catch (error) {
        return handleAnalyticsError(c, 'products', 'Failed to fetch product analytics', error)
    }
})

// GET /analytics/customers - Customer insights (admin only)
analyticsRoutes.get('/customers', ...requireManager, async (c) => {
    try {
        setPrivateAnalyticsHeaders(c)
        // Top customers by spend
        const { results: topCustomers } = await c.env.DB.prepare(`
            SELECT 
                customer_email as email,
                customer_name as name,
                COUNT(*) as order_count,
                SUM(${NET_REVENUE_SQL}) as total_spent
            FROM orders
            WHERE customer_email IS NOT NULL AND ${REVENUE_ELIGIBLE_SQL}
            GROUP BY customer_email
            ORDER BY total_spent DESC
            LIMIT 10
        `).all()

        // New customers per month (last 6 months)
        const { results: newCustomers } = await c.env.DB.prepare(`
            SELECT 
                strftime('%Y-%m', MIN(created_at)) as month,
                COUNT(DISTINCT customer_email) as new_customers
            FROM orders
            WHERE customer_email IS NOT NULL AND ${REVENUE_ELIGIBLE_SQL}
            GROUP BY customer_email
            ORDER BY month DESC
            LIMIT 6
        `).all()

        // Customer retention (repeat vs one-time)
        const retentionStats = await c.env.DB.prepare(`
            SELECT
                SUM(CASE WHEN order_count = 1 THEN 1 ELSE 0 END) as one_time,
                SUM(CASE WHEN order_count > 1 THEN 1 ELSE 0 END) as repeat
            FROM (
                SELECT customer_email, COUNT(*) as order_count
                FROM orders
                WHERE customer_email IS NOT NULL AND ${REVENUE_ELIGIBLE_SQL}
                GROUP BY customer_email
            )
        `).first() as any

        return c.json({
            success: true,
            data: {
                topCustomers: topCustomers.map((c: any) => ({
                    email: c.email,
                    name: c.name,
                    orders: c.order_count,
                    totalSpent: c.total_spent / 100,
                })),
                newCustomersByMonth: newCustomers.map((c: any) => ({
                    month: c.month,
                    count: c.new_customers,
                })),
                retention: {
                    oneTime: retentionStats?.one_time || 0,
                    repeat: retentionStats?.repeat || 0,
                }
            }
        })
    } catch (error) {
        return handleAnalyticsError(c, 'customers', 'Failed to fetch customer analytics', error)
    }
})

// GET /analytics/demographics - Geographic and device data (admin only)
analyticsRoutes.get('/demographics', ...requireManager, async (c) => {
    try {
        setPrivateAnalyticsHeaders(c)
        const days = parseInt(c.req.query('days') || '30')
        const startDate = days > 0
            ? new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
            : null

        // Orders by country (from shipping_address JSON)
        let geoQuery = `
            SELECT 
                json_extract(shipping_address, '$.address.country') as country,
                COUNT(*) as orders,
                SUM(${NET_REVENUE_SQL}) as revenue
            FROM orders
            WHERE shipping_address IS NOT NULL 
              AND ${REVENUE_ELIGIBLE_SQL}
        `
        if (startDate) geoQuery += ` AND DATE(created_at) >= '${startDate}'`
        geoQuery += ` GROUP BY country ORDER BY orders DESC LIMIT 20`

        const { results: geoData } = await c.env.DB.prepare(geoQuery).all()

        // Orders by city/state
        let cityQuery = `
            SELECT 
                json_extract(shipping_address, '$.address.city') as city,
                json_extract(shipping_address, '$.address.state') as state,
                json_extract(shipping_address, '$.address.country') as country,
                COUNT(*) as orders
            FROM orders
            WHERE shipping_address IS NOT NULL 
              AND ${REVENUE_ELIGIBLE_SQL}
        `
        if (startDate) cityQuery += ` AND DATE(created_at) >= '${startDate}'`
        cityQuery += ` GROUP BY city, state, country ORDER BY orders DESC LIMIT 10`

        const { results: cityData } = await c.env.DB.prepare(cityQuery).all()

        // Device breakdown from analytics_events user_agent
        let deviceQuery = `
            SELECT 
                CASE 
                    WHEN user_agent LIKE '%Mobile%' OR user_agent LIKE '%Android%' OR user_agent LIKE '%iPhone%' THEN 'Mobile'
                    WHEN user_agent LIKE '%Tablet%' OR user_agent LIKE '%iPad%' THEN 'Tablet'
                    ELSE 'Desktop'
                END as device,
                COUNT(*) as visits
            FROM analytics_events
            WHERE event_type = 'page_view'
        `
        if (startDate) deviceQuery += ` AND DATE(created_at) >= '${startDate}'`
        deviceQuery += ` GROUP BY device`

        const { results: deviceData } = await c.env.DB.prepare(deviceQuery).all()

        // Browser breakdown
        let browserQuery = `
            SELECT 
                CASE 
                    WHEN user_agent LIKE '%Chrome%' AND user_agent NOT LIKE '%Edg%' THEN 'Chrome'
                    WHEN user_agent LIKE '%Safari%' AND user_agent NOT LIKE '%Chrome%' THEN 'Safari'
                    WHEN user_agent LIKE '%Firefox%' THEN 'Firefox'
                    WHEN user_agent LIKE '%Edg%' THEN 'Edge'
                    ELSE 'Other'
                END as browser,
                COUNT(*) as visits
            FROM analytics_events
            WHERE event_type = 'page_view'
        `
        if (startDate) browserQuery += ` AND DATE(created_at) >= '${startDate}'`
        browserQuery += ` GROUP BY browser ORDER BY visits DESC`

        const { results: browserData } = await c.env.DB.prepare(browserQuery).all()

        // Top referrers
        let refQuery = `
            SELECT 
                COALESCE(referrer, 'Direct') as source,
                COUNT(*) as visits
            FROM analytics_events
            WHERE event_type = 'page_view'
        `
        if (startDate) refQuery += ` AND DATE(created_at) >= '${startDate}'`
        refQuery += ` GROUP BY referrer ORDER BY visits DESC LIMIT 10`

        const { results: referrerData } = await c.env.DB.prepare(refQuery).all()

        // Customer age breakdown (from users table)
        const { results: ageData } = await c.env.DB.prepare(`
            SELECT 
                CASE 
                    WHEN (strftime('%Y', 'now') - strftime('%Y', birth_date)) < 18 THEN 'Under 18'
                    WHEN (strftime('%Y', 'now') - strftime('%Y', birth_date)) BETWEEN 18 AND 24 THEN '18-24'
                    WHEN (strftime('%Y', 'now') - strftime('%Y', birth_date)) BETWEEN 25 AND 34 THEN '25-34'
                    WHEN (strftime('%Y', 'now') - strftime('%Y', birth_date)) BETWEEN 35 AND 44 THEN '35-44'
                    WHEN (strftime('%Y', 'now') - strftime('%Y', birth_date)) BETWEEN 45 AND 54 THEN '45-54'
                    WHEN (strftime('%Y', 'now') - strftime('%Y', birth_date)) >= 55 THEN '55+'
                    ELSE 'Unknown'
                END as age_range,
                COUNT(*) as users
            FROM users
            WHERE deleted_at IS NULL AND birth_date IS NOT NULL
            GROUP BY age_range
            ORDER BY users DESC
        `).all()

        // Gender breakdown
        const { results: genderData } = await c.env.DB.prepare(`
            SELECT 
                COALESCE(gender, 'Not specified') as gender,
                COUNT(*) as users
            FROM users
            WHERE deleted_at IS NULL
            GROUP BY gender
            ORDER BY users DESC
        `).all()

        // Active users (logged in last 7/30 days)
        const activeUsers = await c.env.DB.prepare(`
            SELECT 
                SUM(CASE WHEN DATE(last_login_at) >= DATE('now', '-7 days') THEN 1 ELSE 0 END) as last_7_days,
                SUM(CASE WHEN DATE(last_login_at) >= DATE('now', '-30 days') THEN 1 ELSE 0 END) as last_30_days,
                COUNT(*) as total
            FROM users
            WHERE deleted_at IS NULL AND last_login_at IS NOT NULL
        `).first() as any

        return c.json({
            success: true,
            data: {
                geographic: {
                    byCountry: geoData.map((g: any) => ({
                        country: g.country || 'Unknown',
                        orders: g.orders,
                        revenue: (g.revenue || 0) / 100,
                    })),
                    byCity: cityData.map((c: any) => ({
                        city: c.city || 'Unknown',
                        state: c.state || '',
                        country: c.country || '',
                        orders: c.orders,
                    })),
                },
                devices: deviceData.map((d: any) => ({
                    device: d.device,
                    visits: d.visits,
                })),
                browsers: browserData.map((b: any) => ({
                    browser: b.browser,
                    visits: b.visits,
                })),
                referrers: referrerData.map((r: any) => ({
                    source: r.source === '' || r.source === null ? 'Direct' : r.source,
                    visits: r.visits,
                })),
                customerDemographics: {
                    ageRanges: ageData.map((a: any) => ({
                        range: a.age_range,
                        count: a.users,
                    })),
                    genders: genderData.map((g: any) => ({
                        gender: g.gender,
                        count: g.users,
                    })),
                    activeUsers: {
                        last7Days: activeUsers?.last_7_days || 0,
                        last30Days: activeUsers?.last_30_days || 0,
                        total: activeUsers?.total || 0,
                    },
                },
            }
        })
    } catch (error) {
        return handleAnalyticsError(c, 'demographics', 'Failed to fetch demographics', error)
    }
})

// POST /analytics/search - Track a search query
analyticsRoutes.post('/search', async (c) => {
    try {
        const body = await c.req.json()
        const { query, resultsCount, sessionId, visitorId } = body

        if (!query) {
            return c.json({ success: false, error: 'Query required' }, 400)
        }

        await c.env.DB.prepare(`
            INSERT INTO search_queries (id, query, results_count, session_id, visitor_id)
            VALUES (?, ?, ?, ?, ?)
        `).bind(generateId('search'), query.toLowerCase().trim(), resultsCount || 0, sessionId, visitorId).run()

        return c.json({ success: true })
    } catch (error) {
        return handleAnalyticsError(c, 'search.track', 'Failed to track search', error)
    }
})

// GET /analytics/visitors - Visitor analytics (admin only)
analyticsRoutes.get('/visitors', ...requireManager, async (c) => {
    try {
        // Total visitors by device
        const { results: deviceBreakdown } = await c.env.DB.prepare(`
            SELECT 
                device_type,
                COUNT(*) as count,
                SUM(page_view_count) as total_views,
                SUM(cart_count) as total_carts,
                SUM(purchase_count) as total_purchases
            FROM visitors
            GROUP BY device_type
        `).all()

        // Top visitors (most page views without purchase)
        const { results: topWindowShoppers } = await c.env.DB.prepare(`
            SELECT fingerprint, device_type, browser, page_view_count, cart_count, purchase_count, first_seen_at, last_seen_at
            FROM visitors
            WHERE purchase_count = 0 AND page_view_count > 5
            ORDER BY page_view_count DESC
            LIMIT 20
        `).all()

        // Top buyers
        const { results: topBuyers } = await c.env.DB.prepare(`
            SELECT fingerprint, device_type, browser, page_view_count, purchase_count, total_spent_cents, first_seen_at, last_seen_at
            FROM visitors
            WHERE purchase_count > 0
            ORDER BY total_spent_cents DESC
            LIMIT 20
        `).all()

        // New vs returning visitors (last 30 days)
        const newVsReturning = await c.env.DB.prepare(`
            SELECT 
                SUM(CASE WHEN visit_count = 1 THEN 1 ELSE 0 END) as new_visitors,
                SUM(CASE WHEN visit_count > 1 THEN 1 ELSE 0 END) as returning_visitors,
                COUNT(*) as total
            FROM visitors
            WHERE last_seen_at >= datetime('now', '-30 days')
        `).first() as any

        return c.json({
            success: true,
            data: {
                deviceBreakdown: deviceBreakdown.map((d: any) => ({
                    device: d.device_type || 'unknown',
                    count: d.count,
                    totalViews: d.total_views,
                    totalCarts: d.total_carts,
                    totalPurchases: d.total_purchases,
                })),
                windowShoppers: topWindowShoppers.map((v: any) => ({
                    id: v.fingerprint?.substring(0, 8) + '...',
                    device: v.device_type,
                    browser: v.browser,
                    pageViews: v.page_view_count,
                    cartAdds: v.cart_count,
                    firstSeen: v.first_seen_at,
                    lastSeen: v.last_seen_at,
                })),
                topBuyers: topBuyers.map((v: any) => ({
                    id: v.fingerprint?.substring(0, 8) + '...',
                    device: v.device_type,
                    browser: v.browser,
                    pageViews: v.page_view_count,
                    purchases: v.purchase_count,
                    totalSpent: (v.total_spent_cents || 0) / 100,
                    firstSeen: v.first_seen_at,
                    lastSeen: v.last_seen_at,
                })),
                newVsReturning: {
                    new: newVsReturning?.new_visitors || 0,
                    returning: newVsReturning?.returning_visitors || 0,
                    returningRate: newVsReturning?.total > 0
                        ? Math.round((newVsReturning.returning_visitors / newVsReturning.total) * 100)
                        : 0,
                },
            }
        })
    } catch (error) {
        return handleAnalyticsError(c, 'visitors', 'Failed to fetch visitor analytics', error)
    }
})

// GET /analytics/searches - Search analytics (admin only)
analyticsRoutes.get('/searches', ...requireManager, async (c) => {
    try {
        // Top search queries
        const { results: topQueries } = await c.env.DB.prepare(`
            SELECT 
                query,
                COUNT(*) as search_count,
                AVG(results_count) as avg_results
            FROM search_queries
            GROUP BY query
            ORDER BY search_count DESC
            LIMIT 30
        `).all()

        // Zero-result searches (products customers want but you don't have)
        const { results: zeroResults } = await c.env.DB.prepare(`
            SELECT 
                query,
                COUNT(*) as search_count
            FROM search_queries
            WHERE results_count = 0
            GROUP BY query
            ORDER BY search_count DESC
            LIMIT 20
        `).all()

        return c.json({
            success: true,
            data: {
                topQueries: topQueries.map((q: any) => ({
                    query: q.query,
                    count: q.search_count,
                    avgResults: Math.round(q.avg_results || 0),
                })),
                zeroResults: zeroResults.map((q: any) => ({
                    query: q.query,
                    count: q.search_count,
                })),
            }
        })
    } catch (error) {
        return handleAnalyticsError(c, 'searches', 'Failed to fetch search analytics', error)
    }
})

// GET /analytics/wishlist - Wishlist analytics (admin only)  
analyticsRoutes.get('/wishlist', ...requireManager, async (c) => {
    try {
        // Most wishlisted products
        const { results: mostWishlisted } = await c.env.DB.prepare(`
            SELECT 
                w.product_id,
                p.name,
                COUNT(*) as wishlist_count,
                COALESCE(oi.order_count, 0) as purchase_count
            FROM wishlists w
            LEFT JOIN products p ON p.id = w.product_id
            LEFT JOIN (
                SELECT product_id, COUNT(DISTINCT order_id) as order_count
                FROM order_items
                GROUP BY product_id
            ) oi ON oi.product_id = w.product_id
            GROUP BY w.product_id
            ORDER BY wishlist_count DESC
            LIMIT 20
        `).all()

        // Wishlist to purchase conversion
        const conversion = await c.env.DB.prepare(`
            SELECT 
                COUNT(DISTINCT w.product_id) as wishlisted_products,
                COUNT(DISTINCT CASE WHEN oi.product_id IS NOT NULL THEN w.product_id END) as purchased_products
            FROM wishlists w
            LEFT JOIN order_items oi ON oi.product_id = w.product_id AND oi.order_id IN (
                SELECT id FROM orders WHERE user_id = w.user_id
            )
        `).first() as any

        return c.json({
            success: true,
            data: {
                mostWishlisted: mostWishlisted.map((w: any) => ({
                    productId: w.product_id,
                    name: w.name || 'Unknown Product',
                    wishlistCount: w.wishlist_count,
                    purchaseCount: w.purchase_count,
                    conversionRate: w.wishlist_count > 0
                        ? Math.round((w.purchase_count / w.wishlist_count) * 100)
                        : 0,
                })),
                overallConversion: {
                    wishlisted: conversion?.wishlisted_products || 0,
                    purchased: conversion?.purchased_products || 0,
                    rate: conversion?.wishlisted_products > 0
                        ? Math.round((conversion.purchased_products / conversion.wishlisted_products) * 100)
                        : 0,
                },
            }
        })
    } catch (error) {
        return handleAnalyticsError(c, 'wishlist', 'Failed to fetch wishlist analytics', error)
    }
})

export default analyticsRoutes
