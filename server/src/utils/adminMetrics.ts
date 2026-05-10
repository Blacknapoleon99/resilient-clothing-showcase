export const REVENUE_ELIGIBLE_SQL = `(
  (
    payment_status IN ('paid', 'partially_refunded')
    AND status NOT IN ('failed', 'cancelled')
  )
  OR (
    (payment_status IS NULL OR payment_status = '')
    AND status IN ('paid', 'shipped', 'delivered')
  )
)`

export const NET_REVENUE_SQL = `CASE
  WHEN COALESCE(total_amount, 0) - COALESCE(refunded_amount_cents, 0) < 0 THEN 0
  ELSE COALESCE(total_amount, 0) - COALESCE(refunded_amount_cents, 0)
END`

const LEGACY_REVENUE_STATUSES = new Set(['paid', 'shipped', 'delivered'])
const REVENUE_PAYMENT_STATUSES = new Set(['paid', 'partially_refunded'])
const EXCLUDED_ORDER_STATUSES = new Set(['failed', 'cancelled'])

export type RevenueEligibilityInput = {
  status?: string | null
  paymentStatus?: string | null
  payment_status?: string | null
}

export type NetRevenueInput = {
  totalAmountCents?: number | null
  total_amount?: number | null
  refundedAmountCents?: number | null
  refunded_amount_cents?: number | null
}

export type RevenueStats = {
  orders: number
  revenueCents: number
  avgOrderValueCents: number
}

export type LatestOrderSummary = {
  id: string
  orderNumber: string | null
  status: string | null
  paymentStatus: string | null
  totalAmountCents: number
  refundedAmountCents: number
  customerEmail: string | null
  createdAt: string | null
}

export type AdminOrderSourceSummary = {
  totalOrders: number
  revenueEligibleOrders: number
  netRevenueCents: number
  averageOrderValueCents: number
  orderCountsByStatus: Record<string, number>
  orderCountsByPaymentStatus: Record<string, number>
  latestOrder: LatestOrderSummary | null
  dataFingerprint: string
}

type CountRow = {
  key?: string | null
  count?: number | string | null
}

function normalizeKey(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return trimmed || fallback
}

function asNumber(value: unknown) {
  const numberValue = Number(value || 0)
  return Number.isFinite(numberValue) ? numberValue : 0
}

function sortRecord(record: Record<string, number>) {
  return Object.keys(record)
    .sort()
    .reduce<Record<string, number>>((acc, key) => {
      acc[key] = record[key]
      return acc
    }, {})
}

function normalizeCountRows(rows: CountRow[], fallbackKey: string) {
  return sortRecord(rows.reduce<Record<string, number>>((acc, row) => {
    acc[normalizeKey(row.key, fallbackKey)] = asNumber(row.count)
    return acc
  }, {}))
}

export function isRevenueEligibleOrder(order: RevenueEligibilityInput) {
  const status = normalizeKey(order.status, '').toLowerCase()
  const paymentStatus = normalizeKey(order.paymentStatus ?? order.payment_status, '').toLowerCase()

  if (paymentStatus) {
    return REVENUE_PAYMENT_STATUSES.has(paymentStatus) && !EXCLUDED_ORDER_STATUSES.has(status)
  }

  return LEGACY_REVENUE_STATUSES.has(status)
}

export function getNetRevenueCents(order: NetRevenueInput) {
  const totalAmountCents = asNumber(order.totalAmountCents ?? order.total_amount)
  const refundedAmountCents = asNumber(order.refundedAmountCents ?? order.refunded_amount_cents)
  return Math.max(0, totalAmountCents - refundedAmountCents)
}

export function createDataFingerprint(payload: unknown) {
  const raw = JSON.stringify(payload)
  let hash = 2166136261

  for (let index = 0; index < raw.length; index += 1) {
    hash ^= raw.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return `orders-${(hash >>> 0).toString(16).padStart(8, '0')}`
}

export async function getRevenueStats(
  db: D1Database,
  filter?: { exactDate?: string; startDate?: string },
): Promise<RevenueStats> {
  const params: string[] = []
  const whereParts: string[] = [REVENUE_ELIGIBLE_SQL]

  if (filter?.exactDate) {
    whereParts.unshift('DATE(created_at) = ?')
    params.push(filter.exactDate)
  } else if (filter?.startDate) {
    whereParts.unshift('DATE(created_at) >= ?')
    params.push(filter.startDate)
  }

  const stats = await db.prepare(`
    SELECT
      COUNT(*) as orders,
      COALESCE(SUM(${NET_REVENUE_SQL}), 0) as revenue,
      COALESCE(AVG(${NET_REVENUE_SQL}), 0) as avg_order_value
    FROM orders
    WHERE ${whereParts.join(' AND ')}
  `).bind(...params).first() as any

  return {
    orders: asNumber(stats?.orders),
    revenueCents: asNumber(stats?.revenue),
    avgOrderValueCents: asNumber(stats?.avg_order_value),
  }
}

export async function getRevenueChart(db: D1Database, startDate?: string | null) {
  const params: string[] = []
  const whereParts: string[] = [REVENUE_ELIGIBLE_SQL]

  if (startDate) {
    whereParts.unshift('DATE(created_at) >= ?')
    params.push(startDate)
  }

  const { results } = await db.prepare(`
    SELECT
      DATE(created_at) as date,
      COUNT(*) as orders,
      COALESCE(SUM(${NET_REVENUE_SQL}), 0) as revenue
    FROM orders
    WHERE ${whereParts.join(' AND ')}
    GROUP BY DATE(created_at)
    ORDER BY date ASC
  `).bind(...params).all()

  return (results || []).map((row: any) => ({
    date: row.date,
    orders: asNumber(row.orders),
    revenueCents: asNumber(row.revenue),
  }))
}

export async function getAdminOrderSourceSummary(db: D1Database): Promise<AdminOrderSourceSummary> {
  const totals = await db.prepare(`
    SELECT
      COUNT(*) as total_orders,
      SUM(CASE WHEN ${REVENUE_ELIGIBLE_SQL} THEN 1 ELSE 0 END) as revenue_eligible_orders,
      COALESCE(SUM(CASE WHEN ${REVENUE_ELIGIBLE_SQL} THEN ${NET_REVENUE_SQL} ELSE 0 END), 0) as net_revenue_cents
    FROM orders
  `).first() as any

  const statusCounts = await db.prepare(`
    SELECT COALESCE(status, 'unknown') as key, COUNT(*) as count
    FROM orders
    GROUP BY COALESCE(status, 'unknown')
  `).all()

  const paymentStatusCounts = await db.prepare(`
    SELECT COALESCE(NULLIF(payment_status, ''), 'unknown') as key, COUNT(*) as count
    FROM orders
    GROUP BY COALESCE(NULLIF(payment_status, ''), 'unknown')
  `).all()

  const latest = await db.prepare(`
    SELECT id, order_number, status, payment_status, total_amount, refunded_amount_cents, customer_email, created_at
    FROM orders
    ORDER BY created_at DESC
    LIMIT 1
  `).first() as any

  const totalOrders = asNumber(totals?.total_orders)
  const revenueEligibleOrders = asNumber(totals?.revenue_eligible_orders)
  const netRevenueCents = asNumber(totals?.net_revenue_cents)
  const orderCountsByStatus = normalizeCountRows((statusCounts.results || []) as CountRow[], 'unknown')
  const orderCountsByPaymentStatus = normalizeCountRows((paymentStatusCounts.results || []) as CountRow[], 'unknown')
  const latestOrder = latest
    ? {
        id: String(latest.id),
        orderNumber: latest.order_number || null,
        status: latest.status || null,
        paymentStatus: latest.payment_status || null,
        totalAmountCents: asNumber(latest.total_amount),
        refundedAmountCents: asNumber(latest.refunded_amount_cents),
        customerEmail: latest.customer_email || null,
        createdAt: latest.created_at || null,
      }
    : null

  const fingerprintPayload = {
    totalOrders,
    revenueEligibleOrders,
    netRevenueCents,
    orderCountsByStatus,
    orderCountsByPaymentStatus,
    latestOrder: latestOrder
      ? {
          id: latestOrder.id,
          orderNumber: latestOrder.orderNumber,
          status: latestOrder.status,
          paymentStatus: latestOrder.paymentStatus,
          totalAmountCents: latestOrder.totalAmountCents,
          refundedAmountCents: latestOrder.refundedAmountCents,
          createdAt: latestOrder.createdAt,
        }
      : null,
  }

  return {
    totalOrders,
    revenueEligibleOrders,
    netRevenueCents,
    averageOrderValueCents: revenueEligibleOrders > 0 ? netRevenueCents / revenueEligibleOrders : 0,
    orderCountsByStatus,
    orderCountsByPaymentStatus,
    latestOrder,
    dataFingerprint: createDataFingerprint(fingerprintPayload),
  }
}
