import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../../config'
import { Package, Clock, CheckCircle, XCircle, Eye, ExternalLink, Truck, Save, Copy, FileText, AlertTriangle } from 'lucide-react'

type OrderItem = {
    name: string
    quantity: number
    price: number
    size?: string
    color?: string
    image?: string
}

type ShippingAddress = {
    line1?: string | null
    line2?: string | null
    city?: string | null
    state?: string | null
    postal_code?: string | null
    country?: string | null
    name?: string | null
    phone?: string | null
}

interface OrderSummary {
    id: string
    orderNumber: string
    status: string
    paymentStatus?: string
    refundedAmount?: number
    total: number
    itemCount?: number
    itemSummary?: string
    customerEmail: string
    customerName: string
    customerNote?: string | null
    trackingNumber?: string
    trackingCarrier?: string
    trackingUrl?: string | null
    notes?: string
    stripeSessionId?: string
    fulfillmentHoldReason?: string
    createdAt: string
    updatedAt?: string
    shippedAt?: string
    deliveredAt?: string
}

interface OrderDetail extends OrderSummary {
    items: OrderItem[]
    shippingAddress?: ShippingAddress | null
}

interface OrderCounts {
    total: number
    paid: number
    pending: number
    processing: number
    shipped: number
    delivered: number
    cancelled: number
    failed: number
    refunded?: number
    partiallyRefunded?: number
    disputed?: number
}

interface AdminOrderSource {
    totalOrders: number
    revenueEligibleOrders: number
    netRevenueCents: number
    orderCountsByStatus: Record<string, number>
    orderCountsByPaymentStatus: Record<string, number>
    latestOrder: {
        id: string
        orderNumber: string | null
        status: string | null
        paymentStatus: string | null
        createdAt: string | null
    } | null
    dataFingerprint: string
}

interface Props {
    token: string
}

const STATUS_OPTIONS = [
    { value: 'pending', label: 'Pending' },
    { value: 'paid', label: 'Paid' },
    { value: 'processing', label: 'Processing' },
    { value: 'shipped', label: 'Shipped' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'failed', label: 'Failed' },
]

const CARRIERS = ['USPS', 'UPS', 'FedEx', 'DHL', 'Other']

function getOrderDetailErrorMessage(err: any) {
    const status = err?.response?.status
    const apiError = err?.response?.data?.error

    if (status === 404 && apiError === 'Route not found') {
        return 'This API environment does not have admin order details deployed yet.'
    }

    return apiError || 'Failed to load order details'
}

export default function OrdersManager({ token }: Props) {
    const [orders, setOrders] = useState<OrderSummary[]>([])
    const [orderDetails, setOrderDetails] = useState<Record<string, OrderDetail>>({})
    const [counts, setCounts] = useState<OrderCounts>({ total: 0, paid: 0, pending: 0, processing: 0, shipped: 0, delivered: 0, cancelled: 0, failed: 0 })
    const [orderSource, setOrderSource] = useState<AdminOrderSource | null>(null)
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState<'all' | 'pending' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'failed'>('all')
    const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
    const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null)
    const [detailErrors, setDetailErrors] = useState<Record<string, string>>({})
    const [saving, setSaving] = useState<string | null>(null)
    const [editingOrder, setEditingOrder] = useState<{
        id: string
        status: string
        trackingNumber: string
        trackingCarrier: string
        trackingUrl: string
        notes: string
    } | null>(null)

    useEffect(() => {
        void fetchOrders()
    }, [filter])

    const fetchOrders = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/orders/admin/all?status=${filter}`, {
                headers: { Authorization: `Bearer ${token}` },
            })
            if (res.data.success) {
                setOrders(res.data.data)
                setCounts(res.data.counts)
                setOrderSource(res.data.meta?.orderSource || null)
            }
        } catch (err) {
            console.error('Failed to fetch orders:', err)
            setOrderSource(null)
        } finally {
            setLoading(false)
        }
    }

    const fetchOrderDetail = async (orderId: string, force = false) => {
        if (!force && orderDetails[orderId]) return

        try {
            setLoadingDetailId(orderId)
            setDetailErrors((current) => {
                const next = { ...current }
                delete next[orderId]
                return next
            })

            const res = await axios.get(`${API_BASE}/orders/admin/${orderId}`, {
                headers: { Authorization: `Bearer ${token}` },
            })

            if (res.data.success) {
                setOrderDetails((current) => ({
                    ...current,
                    [orderId]: res.data.data,
                }))
            } else {
                setDetailErrors((current) => ({
                    ...current,
                    [orderId]: res.data.error || 'Failed to load order details',
                }))
            }
        } catch (err: any) {
            const message = getOrderDetailErrorMessage(err)
            if (message === 'This API environment does not have admin order details deployed yet.') {
                console.warn('Admin order detail route is not available in this API environment yet.')
            } else {
                console.error('Failed to fetch order details:', err)
            }
            setDetailErrors((current) => ({
                ...current,
                [orderId]: message,
            }))
        } finally {
            setLoadingDetailId((current) => (current === orderId ? null : current))
        }
    }

    const startEditing = (order: OrderSummary) => {
        setEditingOrder({
            id: order.id,
            status: order.status,
            trackingNumber: order.trackingNumber || '',
            trackingCarrier: order.trackingCarrier || '',
            trackingUrl: order.trackingUrl || '',
            notes: order.notes || '',
        })
    }

    const handleToggleOrder = async (order: OrderSummary) => {
        if (expandedOrder === order.id) {
            setExpandedOrder(null)
            return
        }

        setExpandedOrder(order.id)
        if (!editingOrder || editingOrder.id !== order.id) {
            startEditing(order)
        }
        await fetchOrderDetail(order.id)
    }

    const saveOrder = async () => {
        if (!editingOrder) return

        try {
            setSaving(editingOrder.id)
            await axios.put(`${API_BASE}/orders/admin/${editingOrder.id}`, {
                status: editingOrder.status,
                trackingNumber: editingOrder.trackingNumber || null,
                trackingCarrier: editingOrder.trackingCarrier || null,
                trackingUrl: editingOrder.trackingUrl || null,
                notes: editingOrder.notes || null,
            }, {
                headers: { Authorization: `Bearer ${token}` },
            })

            await fetchOrders()
            await fetchOrderDetail(editingOrder.id, true)
            setEditingOrder(null)
        } catch (err) {
            console.error('Failed to save order:', err)
            alert(getOrderDetailErrorMessage(err))
        } finally {
            setSaving(null)
        }
    }

    const copyTrackingLink = async (orderNumber: string) => {
        const url = `${window.location.origin}/track/${orderNumber}`
        await navigator.clipboard.writeText(url)
        alert('Tracking link copied!')
    }

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'paid': return 'text-green-400 bg-green-400/10'
            case 'processing': return 'text-blue-400 bg-blue-400/10'
            case 'shipped': return 'text-purple-400 bg-purple-400/10'
            case 'delivered': return 'text-emerald-400 bg-emerald-400/10'
            case 'pending': return 'text-yellow-400 bg-yellow-400/10'
            case 'failed':
            case 'cancelled':
                return 'text-red-400 bg-red-400/10'
            default:
                return 'text-gray-400 bg-gray-400/10'
        }
    }

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'paid': return <CheckCircle size={16} />
            case 'processing': return <Clock size={16} />
            case 'shipped': return <Truck size={16} />
            case 'delivered': return <CheckCircle size={16} />
            case 'pending': return <Clock size={16} />
            case 'failed':
            case 'cancelled':
                return <XCircle size={16} />
            default:
                return <Package size={16} />
        }
    }

    const formatDate = (dateStr?: string | null) => {
        if (!dateStr) return '-'

        return new Date(dateStr).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
    }

    const renderShippingLine = (address?: ShippingAddress | null) => {
        if (!address) return 'No shipping address saved.'

        const cityLine = [address.city, address.state, address.postal_code].filter(Boolean).join(', ')
        return (
            <div className="space-y-1">
                {address.name && <div>{address.name}</div>}
                {address.line1 && <div>{address.line1}</div>}
                {address.line2 && <div>{address.line2}</div>}
                {cityLine && <div>{cityLine}</div>}
                {address.country && <div>{address.country}</div>}
                {address.phone && <div className="text-gray-400">{address.phone}</div>}
            </div>
        )
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-8">
                <h2 className="text-4xl font-black">Orders</h2>
            </div>

            <div className="mb-6 rounded-xl border border-zinc-800 bg-zinc-900/80 px-4 py-3 text-xs text-gray-400">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span>API: <span className="text-white">{API_BASE}</span></span>
                    <span>Fingerprint: <span className={orderSource?.dataFingerprint ? 'text-emerald-300' : 'text-yellow-300'}>{orderSource?.dataFingerprint || 'pending'}</span></span>
                    <span>Total DB orders: <span className="text-white">{orderSource?.totalOrders ?? 'unknown'}</span></span>
                    <span>Revenue orders: <span className="text-white">{orderSource?.revenueEligibleOrders ?? 'unknown'}</span></span>
                    <span>Net revenue: <span className="text-white">${(((orderSource?.netRevenueCents || 0) / 100).toFixed(2))}</span></span>
                    <span>Latest order: <span className="text-white">{orderSource?.latestOrder?.orderNumber || orderSource?.latestOrder?.id || 'none'}</span></span>
                </div>
            </div>

            {orderSource && counts.total !== orderSource.totalOrders && (
                <div className="mb-6 rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-5 py-4">
                    <div className="flex items-start gap-3">
                        <AlertTriangle size={20} className="mt-0.5 shrink-0 text-yellow-300" />
                        <div>
                            <p className="font-semibold text-yellow-100">Filtered order count is not the full source count</p>
                            <p className="mt-1 text-sm text-yellow-100/80">
                                The current filter shows {counts.total} orders while the shared data source has {orderSource.totalOrders}.
                                Switch to All Orders before comparing totals across admin accounts.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
                <div onClick={() => setFilter('all')} className={`bg-zinc-900 p-4 border cursor-pointer transition-colors ${filter === 'all' ? 'border-white' : 'border-zinc-800 hover:border-zinc-700'}`}>
                    <div className="flex items-center gap-2 text-gray-400 mb-2"><Package size={18} /><span className="text-sm">All Orders</span></div>
                    <div className="text-3xl font-bold">{counts.total}</div>
                </div>
                <div onClick={() => setFilter('pending')} className={`bg-zinc-900 p-4 border cursor-pointer transition-colors ${filter === 'pending' ? 'border-yellow-500' : 'border-zinc-800 hover:border-zinc-700'}`}>
                    <div className="flex items-center gap-2 text-yellow-400 mb-2"><Clock size={18} /><span className="text-sm">Pending</span></div>
                    <div className="text-3xl font-bold text-yellow-400">{counts.pending}</div>
                </div>
                <div onClick={() => setFilter('paid')} className={`bg-zinc-900 p-4 border cursor-pointer transition-colors ${filter === 'paid' ? 'border-green-500' : 'border-zinc-800 hover:border-zinc-700'}`}>
                    <div className="flex items-center gap-2 text-green-400 mb-2"><CheckCircle size={18} /><span className="text-sm">Paid</span></div>
                    <div className="text-3xl font-bold text-green-400">{counts.paid}</div>
                </div>
                <div onClick={() => setFilter('processing')} className={`bg-zinc-900 p-4 border cursor-pointer transition-colors ${filter === 'processing' ? 'border-blue-500' : 'border-zinc-800 hover:border-zinc-700'}`}>
                    <div className="flex items-center gap-2 text-blue-400 mb-2"><Clock size={18} /><span className="text-sm">Processing</span></div>
                    <div className="text-3xl font-bold text-blue-400">{counts.processing}</div>
                </div>
                <div onClick={() => setFilter('shipped')} className={`bg-zinc-900 p-4 border cursor-pointer transition-colors ${filter === 'shipped' ? 'border-purple-500' : 'border-zinc-800 hover:border-zinc-700'}`}>
                    <div className="flex items-center gap-2 text-purple-400 mb-2"><Truck size={18} /><span className="text-sm">Shipped</span></div>
                    <div className="text-3xl font-bold text-purple-400">{counts.shipped}</div>
                </div>
                <div onClick={() => setFilter('delivered')} className={`bg-zinc-900 p-4 border cursor-pointer transition-colors ${filter === 'delivered' ? 'border-emerald-500' : 'border-zinc-800 hover:border-zinc-700'}`}>
                    <div className="flex items-center gap-2 text-emerald-400 mb-2"><CheckCircle size={18} /><span className="text-sm">Delivered</span></div>
                    <div className="text-3xl font-bold text-emerald-400">{counts.delivered}</div>
                </div>
                <div onClick={() => setFilter('cancelled')} className={`bg-zinc-900 p-4 border cursor-pointer transition-colors ${filter === 'cancelled' ? 'border-red-500' : 'border-zinc-800 hover:border-zinc-700'}`}>
                    <div className="flex items-center gap-2 text-red-400 mb-2"><XCircle size={18} /><span className="text-sm">Cancelled</span></div>
                    <div className="text-3xl font-bold text-red-400">{counts.cancelled}</div>
                </div>
                <div onClick={() => setFilter('failed')} className={`bg-zinc-900 p-4 border cursor-pointer transition-colors ${filter === 'failed' ? 'border-red-500' : 'border-zinc-800 hover:border-zinc-700'}`}>
                    <div className="flex items-center gap-2 text-red-400 mb-2"><XCircle size={18} /><span className="text-sm">Failed</span></div>
                    <div className="text-3xl font-bold text-red-400">{counts.failed}</div>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
            ) : orders.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                    <Package size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No {filter !== 'all' ? filter : ''} orders found</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {orders.map((order) => {
                        const isEditing = editingOrder?.id === order.id
                        const orderDetail = orderDetails[order.id]
                        const items = orderDetail?.items || []
                        const detailError = detailErrors[order.id]
                        const detailLoading = loadingDetailId === order.id && !orderDetail

                        return (
                            <motion.div key={order.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-zinc-900 border border-zinc-800">
                                <div
                                    className="p-4 flex items-center gap-4 cursor-pointer hover:bg-zinc-800/50 transition-colors"
                                    onClick={() => { void handleToggleOrder(order) }}
                                >
                                    <div className="flex-1 grid grid-cols-5 gap-4 items-center">
                                        <div>
                                            <div className="text-xs text-gray-400">Order</div>
                                            <div className="font-bold">{order.orderNumber}</div>
                                            {order.itemSummary && (
                                                <div className="mt-1 text-xs text-gray-500">{order.itemSummary}</div>
                                            )}
                                        </div>
                                        <div><div className="text-xs text-gray-400">Customer</div><div className="text-sm">{order.customerName || order.customerEmail}</div></div>
                                        <div><div className="text-xs text-gray-400">Date</div><div className="text-sm">{formatDate(order.createdAt)}</div></div>
                                        <div><div className="text-xs text-gray-400">Total</div><div className="font-bold">${order.total.toFixed(2)}</div></div>
                                        <div className="flex items-center gap-2">
                                            <span className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 ${getStatusColor(order.status)}`}>
                                                {getStatusIcon(order.status)} {order.status.toUpperCase()}
                                            </span>
                                            {order.paymentStatus && (
                                                <span className="rounded bg-zinc-800 px-2 py-1 text-xs text-gray-300">
                                                    PAY {order.paymentStatus.toUpperCase()}
                                                </span>
                                            )}
                                            {order.trackingNumber && <Truck size={16} className="text-purple-400" />}
                                        </div>
                                    </div>
                                    <Eye size={20} className={`text-gray-400 transition-transform ${expandedOrder === order.id ? 'rotate-180' : ''}`} />
                                </div>

                                {expandedOrder === order.id && (
                                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="border-t border-zinc-800 p-4">
                                        {detailLoading ? (
                                            <div className="flex items-center justify-center py-10">
                                                <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            </div>
                                        ) : detailError ? (
                                            <div className="space-y-4 rounded border border-red-500/30 bg-red-500/10 p-4">
                                                <p className="text-sm text-red-200">{detailError}</p>
                                                <button
                                                    onClick={() => { void fetchOrderDetail(order.id, true) }}
                                                    className="px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] border border-white/20 hover:border-white/40 transition-colors"
                                                >
                                                    Retry
                                                </button>
                                            </div>
                                        ) : orderDetail ? (
                                            <>
                                                <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
                                                    <div className="bg-zinc-800 rounded p-3">
                                                        <div className="text-xs text-gray-400">Order Number</div>
                                                        <div className="mt-1 font-bold break-all">{orderDetail.orderNumber}</div>
                                                    </div>
                                                    <div className="bg-zinc-800 rounded p-3">
                                                        <div className="text-xs text-gray-400">Items</div>
                                                        <div className="mt-1 font-bold">{items.length}</div>
                                                    </div>
                                                    <div className="bg-zinc-800 rounded p-3">
                                                        <div className="text-xs text-gray-400">Placed</div>
                                                        <div className="mt-1 text-sm">{formatDate(orderDetail.createdAt)}</div>
                                                    </div>
                                                    <div className="bg-zinc-800 rounded p-3">
                                                        <div className="text-xs text-gray-400">Updated</div>
                                                        <div className="mt-1 text-sm">{formatDate(orderDetail.updatedAt)}</div>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                                                    <div>
                                                        <h4 className="text-sm font-bold text-gray-400 mb-3">ITEMS</h4>
                                                        <div className="space-y-2">
                                                            {items.length === 0 ? (
                                                                <div className="bg-zinc-800 p-3 rounded text-sm text-gray-400">No order items found.</div>
                                                            ) : (
                                                                items.map((item, idx) => (
                                                                    <div key={idx} className="flex gap-3 bg-zinc-800 p-3 rounded text-sm">
                                                                        {item.image && <img src={item.image} alt={item.name} className="w-14 h-14 object-cover rounded" />}
                                                                        <div className="min-w-0">
                                                                            <div className="font-medium">{item.name}</div>
                                                                            <div className="text-xs text-gray-400 mt-1">{item.color}{item.color && item.size ? ' / ' : ''}{item.size}</div>
                                                                            <div className="text-xs text-gray-500 mt-1">Qty {item.quantity} - ${(item.price * item.quantity).toFixed(2)}</div>
                                                                        </div>
                                                                    </div>
                                                                ))
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="space-y-3">
                                                        <div>
                                                            <h4 className="text-sm font-bold text-gray-400 mb-2">CUSTOMER</h4>
                                                            <div className="bg-zinc-800 p-3 rounded text-sm">
                                                                <div>{orderDetail.customerName || 'No name provided'}</div>
                                                                <div className="text-gray-400 mt-1 break-all">{orderDetail.customerEmail}</div>
                                                            </div>
                                                        </div>

                                                        <div>
                                                            <h4 className="text-sm font-bold text-gray-400 mb-2">SHIPPING</h4>
                                                            <div className="bg-zinc-800 p-3 rounded text-sm">
                                                                {renderShippingLine(orderDetail.shippingAddress)}
                                                            </div>
                                                        </div>

                                                        {orderDetail.customerNote && (
                                                            <div>
                                                                <h4 className="text-sm font-bold text-gray-400 mb-2">CUSTOMER NOTE</h4>
                                                                <div className="bg-zinc-800 p-3 rounded text-sm whitespace-pre-wrap break-words">
                                                                    {orderDetail.customerNote}
                                                                </div>
                                                            </div>
                                                        )}

                                                        {orderDetail.fulfillmentHoldReason && (
                                                            <div>
                                                                <h4 className="text-sm font-bold text-gray-400 mb-2">FULFILLMENT HOLD</h4>
                                                                <div className="bg-yellow-500/10 border border-yellow-500/30 p-3 rounded text-sm text-yellow-100">
                                                                    {orderDetail.fulfillmentHoldReason}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="space-y-3">
                                                        <div>
                                                            <h4 className="text-sm font-bold text-gray-400 mb-2">STATUS</h4>
                                                            <select
                                                                value={isEditing ? editingOrder.status : order.status}
                                                                onChange={(e) => isEditing && setEditingOrder({ ...editingOrder, status: e.target.value })}
                                                                className="w-full bg-zinc-800 border border-zinc-700 rounded px-3 py-2 text-sm"
                                                            >
                                                                {STATUS_OPTIONS.map((opt) => (
                                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                                ))}
                                                            </select>
                                                        </div>

                                                        <div>
                                                            <h4 className="text-sm font-bold text-gray-400 mb-2">TRACKING</h4>
                                                            <div className="flex gap-2 mb-2">
                                                                <select
                                                                    value={isEditing ? editingOrder.trackingCarrier : (order.trackingCarrier || '')}
                                                                    onChange={(e) => isEditing && setEditingOrder({ ...editingOrder, trackingCarrier: e.target.value })}
                                                                    className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm"
                                                                >
                                                                    <option value="">Carrier</option>
                                                                    {CARRIERS.map((carrier) => <option key={carrier} value={carrier}>{carrier}</option>)}
                                                                </select>
                                                                <input
                                                                    type="text"
                                                                    placeholder="Tracking #"
                                                                    value={isEditing ? editingOrder.trackingNumber : (order.trackingNumber || '')}
                                                                    onChange={(e) => isEditing && setEditingOrder({ ...editingOrder, trackingNumber: e.target.value })}
                                                                    className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm"
                                                                />
                                                            </div>
                                                            <button onClick={() => { void copyTrackingLink(order.orderNumber) }} className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300">
                                                                <Copy size={12} /> Copy customer tracking link
                                                            </button>
                                                            {(isEditing ? editingOrder.trackingCarrier : order.trackingCarrier) === 'Other' && (
                                                                <input
                                                                    type="url"
                                                                    placeholder="Carrier tracking URL"
                                                                    value={isEditing ? editingOrder.trackingUrl : (order.trackingUrl || '')}
                                                                    onChange={(e) => isEditing && setEditingOrder({ ...editingOrder, trackingUrl: e.target.value })}
                                                                    className="mt-2 w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm"
                                                                />
                                                            )}
                                                            {order.trackingUrl && (
                                                                <a
                                                                    href={order.trackingUrl}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="mt-2 flex items-center gap-1 text-xs text-green-400 hover:text-green-300"
                                                                >
                                                                    <ExternalLink size={12} /> Open carrier tracking
                                                                </a>
                                                            )}
                                                        </div>

                                                        <div>
                                                            <h4 className="text-sm font-bold text-gray-400 mb-2 flex items-center gap-1"><FileText size={14} /> INTERNAL NOTES</h4>
                                                            <textarea
                                                                placeholder="Private notes..."
                                                                rows={3}
                                                                value={isEditing ? editingOrder.notes : (order.notes || '')}
                                                                onChange={(e) => isEditing && setEditingOrder({ ...editingOrder, notes: e.target.value })}
                                                                className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm resize-none"
                                                            />
                                                        </div>

                                                        <button
                                                            onClick={saveOrder}
                                                            disabled={saving === order.id}
                                                            className="w-full py-2 bg-white text-black font-bold rounded hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
                                                        >
                                                            {saving === order.id ? 'Saving...' : <><Save size={16} /> Save Changes</>}
                                                        </button>

                                                        {orderDetail.stripeSessionId && (
                                                            <a
                                                                href={`https://dashboard.stripe.com/checkout/sessions/${orderDetail.stripeSessionId}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex items-center gap-2 text-xs text-blue-400 hover:text-blue-300"
                                                            >
                                                                <ExternalLink size={12} /> View checkout session in Stripe
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                            </>
                                        ) : null}
                                    </motion.div>
                                )}
                            </motion.div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
