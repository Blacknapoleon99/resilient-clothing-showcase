import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import { API_BASE } from '../../config'
import {
    TrendingUp,
    DollarSign,
    ShoppingBag,
    Users,
    AlertTriangle,
    Loader2,
    RefreshCw,
    Globe,
    Monitor,
    Smartphone,
    Tablet,
    Chrome,
    Link2,
    Clock,
    Heart,
} from 'lucide-react'
import { getAdminApiErrorDetails } from '../../utils/adminApi'

interface Props {
    token: string
}

interface OverviewData {
    today: { orders: number; revenue: number }
    week: { orders: number; revenue: number }
    month: { orders: number; revenue: number }
    allTime: { orders: number; revenue: number; avgOrderValue: number }
    customers: number
    clv?: { average: number; highest: number }
    conversionFunnel?: {
        visitors: number
        addedToCart: number
        startedCheckout: number
        completedOrders: number
        conversionRate: number
    }
    cartAbandonmentRate?: number
    sessionDuration?: {
        average: number
        max: number
    }
    ordersByStatus: Record<string, number>
    lowStockProducts: { id: string; name: string; stock: number }[]
    recentOrders: {
        id: string
        orderNumber: string
        status: string
        paymentStatus?: string | null
        refundedAmount?: number
        total: number
        email: string
        createdAt: string
    }[]
}

interface RevenueData {
    date: string
    orders: number
    revenue: number
}

interface AdminOrderSource {
    totalOrders: number
    revenueEligibleOrders: number
    netRevenueCents: number
    averageOrderValueCents: number
    orderCountsByStatus: Record<string, number>
    orderCountsByPaymentStatus: Record<string, number>
    latestOrder: {
        id: string
        orderNumber: string | null
        status: string | null
        paymentStatus: string | null
        totalAmountCents: number
        refundedAmountCents: number
        customerEmail: string | null
        createdAt: string | null
    } | null
    dataFingerprint: string
}

interface AnalyticsMeta {
    environment: string | null
    frontendUrl: string | null
    apiUrl: string | null
    admin?: {
        email: string
        role: string
    }
    orderSource?: AdminOrderSource
}

interface DemographicsData {
    geographic: {
        byCountry: { country: string; orders: number; revenue: number }[]
        byCity: { city: string; state: string; country: string; orders: number }[]
    }
    devices: { device: string; visits: number }[]
    browsers: { browser: string; visits: number }[]
    referrers: { source: string; visits: number }[]
    customerDemographics?: {
        ageRanges: { range: string; count: number }[]
        genders: { gender: string; count: number }[]
        activeUsers: { last7Days: number; last30Days: number; total: number }
    }
}

const TIME_PERIODS = [
    { label: '7D', days: 7 },
    { label: '30D', days: 30 },
    { label: '60D', days: 60 },
    { label: '90D', days: 90 },
    { label: 'All', days: 0 },
]

import AnalyticsVisitors from './AnalyticsVisitors'
import AnalyticsProducts from './AnalyticsProducts'
import AnalyticsSearches from './AnalyticsSearches'
import AnalyticsWishlist from './AnalyticsWishlist'

export default function AnalyticsDashboard({ token }: Props) {
    const [activeTab, setActiveTab] = useState('overview')
    const [overview, setOverview] = useState<OverviewData | null>(null)
    const [meta, setMeta] = useState<AnalyticsMeta | null>(null)
    const [revenueChart, setRevenueChart] = useState<RevenueData[]>([])
    const [demographics, setDemographics] = useState<DemographicsData | null>(null)
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [selectedPeriod, setSelectedPeriod] = useState(30)
    const [autoRefresh, setAutoRefresh] = useState(false)
    const [error, setError] = useState<{ title: string; message: string } | null>(null)
    const refreshInterval = useRef<number | null>(null)

    const fetchData = async (showLoading = true) => {
        try {
            if (showLoading) setRefreshing(true)
            setError(null)
            const headers = { Authorization: `Bearer ${token}` }
            const [overviewRes, revenueRes, demoRes] = await Promise.all([
                axios.get(`${API_BASE}/analytics/overview`, { headers }),
                axios.get(`${API_BASE}/analytics/revenue?days=${selectedPeriod}`, { headers }),
                axios.get(`${API_BASE}/analytics/demographics?days=${selectedPeriod}`, { headers }),
            ])

            if (overviewRes.data.success) {
                setOverview(overviewRes.data.data)
                setMeta(overviewRes.data.meta || null)
            }
            if (revenueRes.data.success) setRevenueChart(revenueRes.data.data)
            if (demoRes.data.success) setDemographics(demoRes.data.data)
        } catch (err) {
            console.error('Failed to fetch analytics:', err)
            setOverview(null)
            setMeta(null)
            setRevenueChart([])
            setDemographics(null)
            setError(getAdminApiErrorDetails(err, 'Failed to load shared analytics data.'))
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }

    useEffect(() => {
        if (activeTab === 'overview') {
            fetchData()
        } else {
            setLoading(false) // Stop loading when switching tabs since sub-components handle their own loading
        }
    }, [token, selectedPeriod, activeTab])

    // Auto-refresh functionality
    useEffect(() => {
        if (autoRefresh && activeTab === 'overview') {
            refreshInterval.current = window.setInterval(() => {
                fetchData(false)
            }, 30000) // 30 seconds
        } else if (refreshInterval.current) {
            clearInterval(refreshInterval.current)
        }
        return () => {
            if (refreshInterval.current) clearInterval(refreshInterval.current)
        }
    }, [autoRefresh, selectedPeriod, activeTab])

    const handleRefresh = () => {
        if (activeTab === 'overview') {
            fetchData()
        }
        // Sub-components can have their own refresh logic if needed, 
        // but for now this button mainly serves the overview
    }

    if (loading && activeTab === 'overview') {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 size={48} className="animate-spin text-gray-400" />
            </div>
        )
    }

    const maxRevenue = Math.max(...revenueChart.map(d => d.revenue), 1)
    const totalDevices = demographics?.devices.reduce((sum, d) => sum + d.visits, 0) || 1
    const orderSource = meta?.orderSource
    const hasOrdersWithoutRevenue = Boolean(orderSource && orderSource.totalOrders > 0 && orderSource.revenueEligibleOrders === 0)
    const hasOverviewSourceMismatch = Boolean(
        overview && orderSource && overview.allTime.orders !== orderSource.revenueEligibleOrders
    )

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex flex-wrap justify-between items-center gap-4">
                <div className="flex items-center gap-6">
                    <h2 className="text-2xl font-bold">Analytics</h2>

                    {/* Navigation Tabs */}
                    <div className="flex bg-zinc-800 rounded-lg p-1">
                        {[
                            { id: 'overview', label: 'Overview', icon: TrendingUp },
                            { id: 'visitors', label: 'Visitors', icon: Users },
                            { id: 'products', label: 'Products', icon: ShoppingBag },
                            { id: 'searches', label: 'Searches', icon: Globe },
                            { id: 'wishlist', label: 'Wishlist', icon: Heart },
                        ].map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 px-3 py-1.5 rounded text-sm font-medium transition-colors ${activeTab === tab.id
                                    ? 'bg-zinc-700 text-white shadow-sm'
                                    : 'text-gray-400 hover:text-white'
                                    }`}
                            >
                                <tab.icon size={16} />
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    {/* Time Period Selector - Only show for overview */}
                    {activeTab === 'overview' && (
                        <div className="flex bg-zinc-800 rounded-lg p-1">
                            {TIME_PERIODS.map(p => (
                                <button
                                    key={p.days}
                                    onClick={() => setSelectedPeriod(p.days)}
                                    className={`px-3 py-1 rounded text-sm font-medium transition-colors ${selectedPeriod === p.days
                                        ? 'bg-green-500 text-black'
                                        : 'text-gray-400 hover:text-white'
                                        }`}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Auto Refresh Toggle - Only for overview */}
                    {activeTab === 'overview' && (
                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                            <input
                                type="checkbox"
                                checked={autoRefresh}
                                onChange={(e) => setAutoRefresh(e.target.checked)}
                                className="w-4 h-4 rounded bg-zinc-700 border-zinc-600"
                            />
                            <span className={autoRefresh ? 'text-green-400' : 'text-gray-400'}>
                                {autoRefresh ? 'Live On' : 'Live'}
                            </span>
                        </label>
                    )}

                    <button
                        onClick={handleRefresh}
                        disabled={refreshing}
                        className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded transition-colors"
                    >
                        <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Content Area */}
            {activeTab === 'visitors' && <AnalyticsVisitors token={token} />}
            {activeTab === 'products' && <AnalyticsProducts token={token} />}
            {activeTab === 'searches' && <AnalyticsSearches token={token} />}
            {activeTab === 'wishlist' && <AnalyticsWishlist token={token} />}

            {activeTab === 'overview' && (
                <div className="space-y-8 animate-in fade-in duration-500">
                    {error && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-4">
                            <div className="flex items-start gap-3">
                                <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red-300" />
                                <div>
                                    <p className="font-semibold text-red-200">{error.title}</p>
                                    <p className="mt-1 text-sm text-red-100/90">{error.message}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    <AdminDataSourceStrip meta={meta} />

                    {hasOrdersWithoutRevenue && (
                        <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-5 py-4">
                            <div className="flex items-start gap-3">
                                <AlertTriangle size={20} className="mt-0.5 shrink-0 text-yellow-300" />
                                <div>
                                    <p className="font-semibold text-yellow-100">Orders exist, but none count as paid revenue</p>
                                    <p className="mt-1 text-sm text-yellow-100/80">
                                        The API returned {orderSource?.totalOrders || 0} total orders, but 0 match the paid revenue rule.
                                        Check order payment_status/status before treating this as no data.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {hasOverviewSourceMismatch && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-4">
                            <div className="flex items-start gap-3">
                                <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red-300" />
                                <div>
                                    <p className="font-semibold text-red-100">Analytics source mismatch detected</p>
                                    <p className="mt-1 text-sm text-red-100/80">
                                        Overview shows {overview?.allTime.orders || 0} revenue orders, but the shared source says {orderSource?.revenueEligibleOrders || 0}.
                                        Compare the direct API responses before trusting rendered dashboard totals.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {!overview ? (
                        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center">
                            <AlertTriangle size={48} className="mx-auto mb-4 text-red-300" />
                            <p className="text-lg font-semibold text-white">Analytics data is unavailable</p>
                            <p className="mt-2 text-sm text-gray-400">
                                {error?.message || 'The dashboard could not load shared analytics data.'}
                            </p>
                        </div>
                    ) : (
                        <>
                    {/* Key Metrics Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <MetricCard
                            title="Today's Revenue"
                            value={`$${overview?.today.revenue.toFixed(2) || '0.00'}`}
                            subtext={`${overview?.today.orders || 0} orders`}
                            icon={<DollarSign size={24} />}
                            color="green"
                        />
                        <MetricCard
                            title="This Week"
                            value={`$${overview?.week.revenue.toFixed(2) || '0.00'}`}
                            subtext={`${overview?.week.orders || 0} orders`}
                            icon={<TrendingUp size={24} />}
                            color="blue"
                        />
                        <MetricCard
                            title="This Month"
                            value={`$${overview?.month.revenue.toFixed(2) || '0.00'}`}
                            subtext={`${overview?.month.orders || 0} orders`}
                            icon={<ShoppingBag size={24} />}
                            color="purple"
                        />
                        <MetricCard
                            title="Total Customers"
                            value={overview?.customers.toString() || '0'}
                            subtext={`Avg. order: $${overview?.allTime.avgOrderValue.toFixed(2) || '0.00'}`}
                            icon={<Users size={24} />}
                            color="yellow"
                        />
                    </div>

                    {/* All-Time Stats */}
                    <div className="bg-gradient-to-r from-zinc-900 to-zinc-800 border border-zinc-700 rounded-lg p-6">
                        <h3 className="text-lg font-bold mb-4">All-Time Performance</h3>
                        <div className="grid grid-cols-3 gap-8 text-center">
                            <div>
                                <p className="text-4xl font-black text-green-400">${overview?.allTime.revenue.toLocaleString() || '0'}</p>
                                <p className="text-gray-400 mt-1">Total Revenue</p>
                            </div>
                            <div>
                                <p className="text-4xl font-black text-blue-400">{overview?.allTime.orders || 0}</p>
                                <p className="text-gray-400 mt-1">Total Orders</p>
                            </div>
                            <div>
                                <p className="text-4xl font-black text-purple-400">${overview?.allTime.avgOrderValue.toFixed(2) || '0'}</p>
                                <p className="text-gray-400 mt-1">Avg. Order Value</p>
                            </div>
                        </div>
                    </div>

                    {/* CLV, Conversion Funnel, Cart Abandonment, Session Duration */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {/* Customer Lifetime Value */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <DollarSign size={20} className="text-emerald-400" />
                                Customer Lifetime Value
                            </h3>
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-gray-400">Average CLV</span>
                                    <span className="text-2xl font-bold text-emerald-400">
                                        ${overview?.clv?.average.toFixed(2) || '0.00'}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-gray-400">Highest CLV</span>
                                    <span className="text-xl font-bold text-yellow-400">
                                        ${overview?.clv?.highest.toFixed(2) || '0.00'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Conversion Funnel */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <TrendingUp size={20} className="text-blue-400" />
                                Conversion Funnel
                            </h3>
                            <div className="space-y-3">
                                {[
                                    { label: 'Visitors', value: overview?.conversionFunnel?.visitors || 0, color: 'bg-blue-500/40' },
                                    { label: 'Added to Cart', value: overview?.conversionFunnel?.addedToCart || 0, color: 'bg-purple-500/40' },
                                    { label: 'Checkout', value: overview?.conversionFunnel?.startedCheckout || 0, color: 'bg-orange-500/40' },
                                    { label: 'Purchased', value: overview?.conversionFunnel?.completedOrders || 0, color: 'bg-green-500/40' },
                                ].map((step, i) => {
                                    const maxVal = overview?.conversionFunnel?.visitors || 1
                                    return (
                                        <div key={i} className="flex items-center gap-3">
                                            <div className="w-24 text-sm text-gray-400">{step.label}</div>
                                            <div className="flex-1 h-5 bg-zinc-800 rounded overflow-hidden">
                                                <div
                                                    className={`h-full ${step.color} rounded transition-all`}
                                                    style={{ width: `${(step.value / maxVal) * 100}%` }}
                                                />
                                            </div>
                                            <div className="w-12 text-right text-sm">{step.value}</div>
                                        </div>
                                    )
                                })}
                                <div className="pt-2 border-t border-zinc-700 text-center">
                                    <span className="text-gray-400">Conversion Rate: </span>
                                    <span className="text-xl font-bold text-green-400">
                                        {overview?.conversionFunnel?.conversionRate.toFixed(2) || '0.00'}%
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Cart Abandonment */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <ShoppingBag size={20} className="text-red-400" />
                                Cart Abandonment
                            </h3>
                            <div className="flex flex-col items-center justify-center h-32">
                                <p className="text-5xl font-black text-red-400">
                                    {overview?.cartAbandonmentRate || 0}%
                                </p>
                                <p className="text-gray-400 mt-2">of carts abandoned</p>
                            </div>
                            <p className="text-xs text-gray-500 text-center mt-2">
                                Based on last 30 days
                            </p>
                        </div>

                        {/* Session Duration */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Clock size={20} className="text-purple-400" />
                                Avg. Session
                            </h3>
                            <div className="flex flex-col items-center justify-center h-32">
                                <p className="text-4xl font-black text-purple-400">
                                    {overview?.sessionDuration ?
                                        `${Math.floor(overview.sessionDuration.average / 60)}m ${overview.sessionDuration.average % 60}s`
                                        : '0m 0s'
                                    }
                                </p>
                                <p className="text-gray-400 mt-2 text-sm text-center">
                                    Max: {overview?.sessionDuration ?
                                        `${Math.floor(overview.sessionDuration.max / 60)}m ${overview.sessionDuration.max % 60}s`
                                        : '0m 0s'
                                    }
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Revenue Chart */}
                    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                        <h3 className="text-lg font-bold mb-4">Revenue ({selectedPeriod === 0 ? 'All Time' : `Last ${selectedPeriod} Days`})</h3>
                        <div className="h-48 flex items-end gap-1">
                            {revenueChart.length === 0 ? (
                                <p className="text-gray-500 m-auto">No data yet</p>
                            ) : (
                                revenueChart.map((day, i) => (
                                    <div
                                        key={i}
                                        className="flex-1 bg-green-500/20 hover:bg-green-500/40 transition-colors rounded-t relative group"
                                        style={{ height: `${(day.revenue / maxRevenue) * 100}%`, minHeight: '4px' }}
                                    >
                                        <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-zinc-800 text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap z-10">
                                            {day.date}: ${day.revenue.toFixed(2)} ({day.orders} orders)
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Geographic & Device Data */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Orders by Country */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Globe size={20} className="text-blue-400" />
                                Orders by Country
                            </h3>
                            {!demographics?.geographic.byCountry.length ? (
                                <p className="text-gray-500">No geographic data yet</p>
                            ) : (
                                <div className="space-y-3">
                                    {demographics.geographic.byCountry.slice(0, 8).map((c, i) => {
                                        const maxOrders = demographics.geographic.byCountry[0]?.orders || 1
                                        return (
                                            <div key={i} className="flex items-center gap-3">
                                                <div className="w-24 text-sm truncate">{c.country}</div>
                                                <div className="flex-1 h-6 bg-zinc-800 rounded overflow-hidden">
                                                    <div
                                                        className="h-full bg-blue-500/50 rounded transition-all"
                                                        style={{ width: `${(c.orders / maxOrders) * 100}%` }}
                                                    />
                                                </div>
                                                <div className="w-20 text-right text-sm">
                                                    <span className="text-white">{c.orders}</span>
                                                    <span className="text-gray-500 ml-1">orders</span>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Device Breakdown */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Monitor size={20} className="text-purple-400" />
                                Traffic by Device
                            </h3>
                            {!demographics?.devices.length ? (
                                <p className="text-gray-500">No device data yet</p>
                            ) : (
                                <div className="space-y-4">
                                    {demographics.devices.map((d, i) => {
                                        const percentage = Math.round((d.visits / totalDevices) * 100)
                                        const Icon = d.device === 'Mobile' ? Smartphone : d.device === 'Tablet' ? Tablet : Monitor
                                        return (
                                            <div key={i} className="flex items-center gap-3">
                                                <Icon size={20} className="text-gray-400" />
                                                <div className="w-20 text-sm">{d.device}</div>
                                                <div className="flex-1 h-6 bg-zinc-800 rounded overflow-hidden">
                                                    <div
                                                        className="h-full bg-purple-500/50 rounded transition-all"
                                                        style={{ width: `${percentage}%` }}
                                                    />
                                                </div>
                                                <div className="w-16 text-right text-sm">
                                                    <span className="text-white font-bold">{percentage}%</span>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Browser & Referrer Data */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Browser Breakdown */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Chrome size={20} className="text-yellow-400" />
                                Traffic by Browser
                            </h3>
                            {!demographics?.browsers.length ? (
                                <p className="text-gray-500">No browser data yet</p>
                            ) : (
                                <div className="space-y-3">
                                    {demographics.browsers.slice(0, 5).map((b, i) => {
                                        const maxVisits = demographics.browsers[0]?.visits || 1
                                        return (
                                            <div key={i} className="flex items-center gap-3">
                                                <div className="w-20 text-sm">{b.browser}</div>
                                                <div className="flex-1 h-5 bg-zinc-800 rounded overflow-hidden">
                                                    <div
                                                        className="h-full bg-yellow-500/40 rounded transition-all"
                                                        style={{ width: `${(b.visits / maxVisits) * 100}%` }}
                                                    />
                                                </div>
                                                <div className="w-16 text-right text-sm text-gray-400">{b.visits}</div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Top Referrers */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Link2 size={20} className="text-green-400" />
                                Traffic Sources
                            </h3>
                            {!demographics?.referrers.length ? (
                                <p className="text-gray-500">No referrer data yet</p>
                            ) : (
                                <div className="space-y-3">
                                    {demographics.referrers.slice(0, 5).map((r, i) => {
                                        const maxVisits = demographics.referrers[0]?.visits || 1
                                        return (
                                            <div key={i} className="flex items-center gap-3">
                                                <div className="w-32 text-sm truncate">{r.source}</div>
                                                <div className="flex-1 h-5 bg-zinc-800 rounded overflow-hidden">
                                                    <div
                                                        className="h-full bg-green-500/40 rounded transition-all"
                                                        style={{ width: `${(r.visits / maxVisits) * 100}%` }}
                                                    />
                                                </div>
                                                <div className="w-16 text-right text-sm text-gray-400">{r.visits}</div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Customer Demographics */}
                    {demographics?.customerDemographics && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Age Ranges */}
                            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                    <Users size={20} className="text-pink-400" />
                                    Customer Age Ranges
                                </h3>
                                {!demographics.customerDemographics.ageRanges.length ? (
                                    <p className="text-gray-500">No age data yet</p>
                                ) : (
                                    <div className="space-y-3">
                                        {demographics.customerDemographics.ageRanges.map((a, i) => {
                                            const maxCount = demographics.customerDemographics!.ageRanges[0]?.count || 1
                                            return (
                                                <div key={i} className="flex items-center gap-3">
                                                    <div className="w-20 text-sm">{a.range}</div>
                                                    <div className="flex-1 h-5 bg-zinc-800 rounded overflow-hidden">
                                                        <div
                                                            className="h-full bg-pink-500/40 rounded transition-all"
                                                            style={{ width: `${(a.count / maxCount) * 100}%` }}
                                                        />
                                                    </div>
                                                    <div className="w-12 text-right text-sm text-gray-400">{a.count}</div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Gender */}
                            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                    <Users size={20} className="text-cyan-400" />
                                    Customer Gender
                                </h3>
                                {!demographics.customerDemographics.genders.length ? (
                                    <p className="text-gray-500">No gender data yet</p>
                                ) : (
                                    <div className="space-y-3">
                                        {demographics.customerDemographics.genders.map((g, i) => {
                                            const maxCount = demographics.customerDemographics!.genders[0]?.count || 1
                                            return (
                                                <div key={i} className="flex items-center gap-3">
                                                    <div className="w-28 text-sm capitalize">{g.gender}</div>
                                                    <div className="flex-1 h-5 bg-zinc-800 rounded overflow-hidden">
                                                        <div
                                                            className="h-full bg-cyan-500/40 rounded transition-all"
                                                            style={{ width: `${(g.count / maxCount) * 100}%` }}
                                                        />
                                                    </div>
                                                    <div className="w-12 text-right text-sm text-gray-400">{g.count}</div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Active Users */}
                            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                    <Users size={20} className="text-emerald-400" />
                                    Active Users
                                </h3>
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center">
                                        <span className="text-gray-400">Last 7 days</span>
                                        <span className="text-2xl font-bold text-emerald-400">
                                            {demographics.customerDemographics.activeUsers.last7Days}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-gray-400">Last 30 days</span>
                                        <span className="text-2xl font-bold text-blue-400">
                                            {demographics.customerDemographics.activeUsers.last30Days}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center pt-2 border-t border-zinc-700">
                                        <span className="text-gray-400">Total tracked</span>
                                        <span className="text-lg font-bold text-gray-300">
                                            {demographics.customerDemographics.activeUsers.total}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Orders by Status & Low Stock */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Orders by Status */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4">Orders by Status</h3>
                            <div className="space-y-3">
                                {Object.entries(overview?.ordersByStatus || {}).map(([status, count]) => (
                                    <div key={status} className="flex justify-between items-center">
                                        <span className="capitalize">{status}</span>
                                        <span className={`px-3 py-1 rounded-full text-sm font-bold ${getStatusColor(status)}`}>
                                            {count}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Low Stock Alerts */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <AlertTriangle size={20} className="text-yellow-500" />
                                Low Stock Alerts
                            </h3>
                            {overview?.lowStockProducts.length === 0 ? (
                                <p className="text-gray-500">All products are well-stocked</p>
                            ) : (
                                <div className="space-y-3">
                                    {overview?.lowStockProducts.map(p => (
                                        <div key={p.id} className="flex justify-between items-center">
                                            <span className="truncate">{p.name}</span>
                                            <span className={`px-3 py-1 rounded-full text-sm font-bold ${p.stock === 0 ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'
                                                }`}>
                                                {p.stock === 0 ? 'OUT OF STOCK' : `${p.stock} left`}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Recent Orders */}
                    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                        <h3 className="text-lg font-bold mb-4">Recent Orders</h3>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="text-left text-gray-400 text-sm">
                                        <th className="pb-3">Order</th>
                                        <th className="pb-3">Customer</th>
                                        <th className="pb-3">Status</th>
                                        <th className="pb-3 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {overview?.recentOrders.map(o => (
                                        <tr key={o.id} className="border-t border-zinc-800">
                                            <td className="py-3 font-mono text-sm">{o.orderNumber}</td>
                                            <td className="py-3 text-gray-400">{o.email}</td>
                                            <td className="py-3">
                                                <span className={`px-2 py-1 rounded text-xs font-bold ${getStatusColor(o.status)}`}>
                                                    {o.status.toUpperCase()}
                                                </span>
                                            </td>
                                            <td className="py-3 text-right font-bold">${o.total.toFixed(2)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                        </>
                    )}
                </div>
            )}
        </div>
    )
}

function AdminDataSourceStrip({ meta }: { meta: AnalyticsMeta | null }) {
    const orderSource = meta?.orderSource

    return (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 px-4 py-3 text-xs text-gray-400">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span>Environment: <span className="text-white">{meta?.environment || 'unknown'}</span></span>
                <span>Frontend: <span className="text-white">{meta?.frontendUrl || window.location.origin}</span></span>
                <span>API: <span className="text-white">{meta?.apiUrl || API_BASE}</span></span>
                <span>Fingerprint: <span className={orderSource?.dataFingerprint ? 'text-emerald-300' : 'text-yellow-300'}>{orderSource?.dataFingerprint || 'pending'}</span></span>
                {meta?.admin && (
                    <span>Admin: <span className="text-white">{meta.admin.email} ({meta.admin.role})</span></span>
                )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span>Total DB orders: <span className="text-white">{orderSource?.totalOrders ?? 'unknown'}</span></span>
                <span>Revenue orders: <span className="text-white">{orderSource?.revenueEligibleOrders ?? 'unknown'}</span></span>
                <span>Net revenue: <span className="text-white">${(((orderSource?.netRevenueCents || 0) / 100).toFixed(2))}</span></span>
                <span>Latest order: <span className="text-white">{orderSource?.latestOrder?.orderNumber || orderSource?.latestOrder?.id || 'none'}</span></span>
            </div>
        </div>
    )
}

// Metric Card Component
function MetricCard({ title, value, subtext, icon, color }: {
    title: string
    value: string
    subtext: string
    icon: React.ReactNode
    color: 'green' | 'blue' | 'purple' | 'yellow'
}) {
    const colorClasses = {
        green: 'bg-green-500/10 text-green-400 border-green-500/20',
        blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
        purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
        yellow: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    }

    return (
        <div className={`rounded-lg border p-6 ${colorClasses[color]}`}>
            <div className="flex justify-between items-start">
                <div>
                    <p className="text-sm opacity-70">{title}</p>
                    <p className="text-3xl font-black mt-1">{value}</p>
                    <p className="text-sm opacity-50 mt-1">{subtext}</p>
                </div>
                <div className="opacity-50">{icon}</div>
            </div>
        </div>
    )
}

function getStatusColor(status: string): string {
    const colors: Record<string, string> = {
        pending: 'bg-yellow-500/20 text-yellow-400',
        paid: 'bg-green-500/20 text-green-400',
        shipped: 'bg-blue-500/20 text-blue-400',
        delivered: 'bg-emerald-500/20 text-emerald-400',
        failed: 'bg-red-500/20 text-red-400',
    }
    return colors[status] || 'bg-gray-500/20 text-gray-400'
}
