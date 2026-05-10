import { useState, useEffect } from 'react'
import axios from 'axios'
import { API_BASE } from '../../config'
import {
    Eye,
    TrendingDown,
    AlertCircle
} from 'lucide-react'
import { getAdminApiErrorDetails } from '../../utils/adminApi'

interface ProductData {
    mostViewed: {
        productId: string
        name: string
        views: number
        uniqueViewers: number
    }[]
    lowConversion: {
        productId: string
        name: string
        views: number
        orders: number
    }[]
}

export default function AnalyticsProducts({ token }: { token: string }) {
    const [productData, setProductData] = useState<ProductData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        const fetchData = async () => {
            try {
                setError(null)
                const res = await axios.get(`${API_BASE}/analytics/products`, { headers: { Authorization: `Bearer ${token}` } })
                if (res.data.success) {
                    setProductData(res.data.data)
                } else {
                    setError('Failed to load product analytics')
                }
            } catch (err) {
                console.error('Failed to fetch product analytics:', err)
                setProductData(null)
                const errorDetails = getAdminApiErrorDetails(err, 'Failed to load product analytics.')
                setError(`${errorDetails.title}: ${errorDetails.message}`)
            } finally {
                setLoading(false)
            }
        }
        fetchData()
    }, [token])

    if (loading) return <div className="text-center py-20 text-gray-400">Loading product data...</div>

    if (error) {
        return (
            <div className="text-center py-20">
                <AlertCircle size={48} className="mx-auto mb-4 text-red-400" />
                <p className="text-red-400">{error}</p>
            </div>
        )
    }

    // Handle case when productData is null or empty
    if (!productData) {
        return (
            <div className="text-center py-20">
                <Eye size={48} className="mx-auto mb-4 text-gray-500 opacity-50" />
                <p className="text-gray-500">No product analytics data available yet.</p>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Most Viewed Products */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <Eye size={20} className="text-blue-400" />
                        Most Viewed Products
                    </h3>
                    {!productData.mostViewed?.length ? (
                        <p className="text-gray-500">No view data yet</p>
                    ) : (
                        <div className="space-y-3">
                            {productData.mostViewed.slice(0, 8).map((p, i) => (
                                <div key={i} className="flex items-center justify-between">
                                    <div className="flex items-center gap-3 overflow-hidden">
                                        <div className="w-6 text-sm text-gray-500 font-mono">#{i + 1}</div>
                                        <div className="truncate text-sm font-medium">{p.name}</div>
                                    </div>
                                    <div className="text-sm text-blue-400 font-bold">{p.views} views</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Low Conversion (High Views, Low Sales) */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <TrendingDown size={20} className="text-orange-400" />
                        Low Conversion Products
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">High interest but low sales.</p>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-gray-400">
                                    <th className="pb-3">Product</th>
                                    <th className="pb-3 text-right">Views</th>
                                    <th className="pb-3 text-right">Orders</th>
                                    <th className="pb-3 text-right">Rate</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800">
                                {productData.lowConversion?.map((item, i) => {
                                    const rate = item.views > 0 ? (item.orders / item.views * 100).toFixed(1) : '0.0'
                                    return (
                                        <tr key={i}>
                                            <td className="py-3 font-medium truncate max-w-[150px]">{item.name}</td>
                                            <td className="py-3 text-right">{item.views}</td>
                                            <td className="py-3 text-right text-orange-400">{item.orders}</td>
                                            <td className="py-3 text-right text-gray-500">{rate}%</td>
                                        </tr>
                                    )
                                })}
                                {(!productData.lowConversion || productData.lowConversion.length === 0) && (
                                    <tr><td colSpan={4} className="text-center py-4 text-gray-500">No issues detected</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    )
}

