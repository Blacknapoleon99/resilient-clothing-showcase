import { useState, useEffect } from 'react'
import axios from 'axios'
import { API_BASE } from '../../config'
import {
    Users,
    Smartphone,
    Monitor,
    Tablet,
    Clock,
    ShoppingBag,
    Eye,
    Globe,
    CreditCard
} from 'lucide-react'
import { getAdminApiErrorDetails } from '../../utils/adminApi'

interface VisitorData {
    deviceBreakdown: {
        device: string
        count: number
        totalViews: number
        totalCarts: number
        totalPurchases: number
    }[]
    windowShoppers: {
        id: string
        device: string
        browser: string
        pageViews: number
        cartAdds: number
        firstSeen: string
        lastSeen: string
    }[]
    topBuyers: {
        id: string
        device: string
        browser: string
        pageViews: number
        purchases: number
        totalSpent: number
        firstSeen: string
        lastSeen: string
    }[]
    newVsReturning: {
        new: number
        returning: number
        returningRate: number
    }
}

export default function AnalyticsVisitors({ token }: { token: string }) {
    const [data, setData] = useState<VisitorData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<{ title: string; message: string } | null>(null)

    useEffect(() => {
        const fetchData = async () => {
            try {
                setError(null)
                const res = await axios.get(`${API_BASE}/analytics/visitors`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                if (res.data.success) setData(res.data.data)
            } catch (err) {
                console.error('Failed to fetch visitor analytics:', err)
                setData(null)
                setError(getAdminApiErrorDetails(err, 'Failed to load visitor analytics.'))
            } finally {
                setLoading(false)
            }
        }
        fetchData()
    }, [token])

    if (loading) return <div className="text-center py-20 text-gray-400">Loading visitor data...</div>

    if (error) {
        return (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-6 py-10 text-center">
                <Users size={48} className="mx-auto mb-4 text-red-300" />
                <p className="text-lg font-semibold text-red-200">{error.title}</p>
                <p className="mt-2 text-sm text-red-100/90">{error.message}</p>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* High Level Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <Users size={20} className="text-blue-400" />
                        Returning Visitors
                    </h3>
                    <div className="flex items-end justify-between">
                        <div>
                            <p className="text-4xl font-black text-blue-400">{data?.newVsReturning.returningRate}%</p>
                            <p className="text-gray-400 text-sm mt-1">Return Rate</p>
                        </div>
                        <div className="text-right">
                            <p className="text-sm font-bold text-white">{data?.newVsReturning.returning}</p>
                            <p className="text-xs text-gray-500">Returning</p>
                        </div>
                        <div className="text-right">
                            <p className="text-sm font-bold text-white">{data?.newVsReturning.new}</p>
                            <p className="text-xs text-gray-500">New</p>
                        </div>
                    </div>
                    <p className="text-xs text-gray-500 mt-4 text-center">Based on last 30 days</p>
                </div>

                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 col-span-2">
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <Monitor size={20} className="text-purple-400" />
                        Device Performance
                    </h3>
                    <div className="space-y-4">
                        {data?.deviceBreakdown.map((d, i) => {
                            const Icon = d.device === 'mobile' ? Smartphone : d.device === 'tablet' ? Tablet : Monitor
                            const purchaseRate = d.count > 0 ? Math.round((d.totalPurchases / d.count) * 100) : 0
                            return (
                                <div key={i} className="flex items-center gap-6">
                                    <div className="flex items-center gap-2 w-24">
                                        <Icon size={18} className="text-gray-400" />
                                        <span className="text-sm capitalize">{d.device}</span>
                                    </div>
                                    <div className="flex-1 grid grid-cols-3 gap-4 text-center">
                                        <div>
                                            <p className="text-xs text-gray-500">Visitors</p>
                                            <p className="text-sm font-bold">{d.count}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-500">Page Views</p>
                                            <p className="text-sm font-bold">{d.totalViews}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-500">Purchase Rate</p>
                                            <p className={`text-sm font-bold ${purchaseRate > 0 ? 'text-green-400' : 'text-gray-500'}`}>{purchaseRate}%</p>
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Window Shoppers */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <Eye size={20} className="text-yellow-400" />
                        Top Window Shoppers
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">Users with most page views who haven't bought anything yet.</p>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-gray-400">
                                    <th className="pb-3">User ID</th>
                                    <th className="pb-3">Device</th>
                                    <th className="pb-3 text-right">Views</th>
                                    <th className="pb-3 text-right">Last Seen</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800">
                                {data?.windowShoppers.map(userData => (
                                    <tr key={userData.id}>
                                        <td className="py-3 font-mono text-gray-400">{userData.id}</td>
                                        <td className="py-3 capitalize">{userData.device}</td>
                                        <td className="py-3 text-right text-yellow-400 font-bold">{userData.pageViews}</td>
                                        <td className="py-3 text-right text-gray-500">{new Date(userData.lastSeen).toLocaleDateString()}</td>
                                    </tr>
                                ))}
                                {data?.windowShoppers.length === 0 && (
                                    <tr><td colSpan={4} className="text-center py-4 text-gray-500">No data available</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Top Buyers */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <CreditCard size={20} className="text-green-400" />
                        Top Spenders
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">Your most valuable customers based on total spend.</p>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-gray-400">
                                    <th className="pb-3">User ID</th>
                                    <th className="pb-3">Purchases</th>
                                    <th className="pb-3 text-right">Total Spent</th>
                                    <th className="pb-3 text-right">Last Seen</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800">
                                {data?.topBuyers.map(userData => (
                                    <tr key={userData.id}>
                                        <td className="py-3 font-mono text-gray-400">{userData.id}</td>
                                        <td className="py-3">{userData.purchases}</td>
                                        <td className="py-3 text-right text-green-400 font-bold">${userData.totalSpent.toFixed(2)}</td>
                                        <td className="py-3 text-right text-gray-500">{new Date(userData.lastSeen).toLocaleDateString()}</td>
                                    </tr>
                                ))}
                                {data?.topBuyers.length === 0 && (
                                    <tr><td colSpan={4} className="text-center py-4 text-gray-500">No data available</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    )
}
