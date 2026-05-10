import { useState, useEffect } from 'react'
import axios from 'axios'
import { API_BASE } from '../../config'
import {
    Heart,
    ArrowRight
} from 'lucide-react'
import { getAdminApiErrorDetails } from '../../utils/adminApi'

interface WishlistData {
    mostWishlisted: {
        productId: string
        name: string
        wishlistCount: number
        purchaseCount: number
        conversionRate: number
    }[]
    overallConversion: {
        wishlisted: number
        purchased: number
        rate: number
    }
}

export default function AnalyticsWishlist({ token }: { token: string }) {
    const [wishlistData, setWishlistData] = useState<WishlistData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<{ title: string; message: string } | null>(null)

    useEffect(() => {
        const fetchData = async () => {
            try {
                setError(null)
                const res = await axios.get(`${API_BASE}/analytics/wishlist`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                if (res.data.success) setWishlistData(res.data.data)
            } catch (err) {
                console.error('Failed to fetch wishlist analytics:', err)
                setWishlistData(null)
                setError(getAdminApiErrorDetails(err, 'Failed to load wishlist analytics.'))
            } finally {
                setLoading(false)
            }
        }
        fetchData()
    }, [token])

    if (loading) return <div className="text-center py-20 text-gray-400">Loading wishlist data...</div>

    if (error) {
        return (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-6 py-10 text-center">
                <Heart size={48} className="mx-auto mb-4 text-red-300" />
                <p className="text-lg font-semibold text-red-200">{error.title}</p>
                <p className="mt-2 text-sm text-red-100/90">{error.message}</p>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Wishlist Funnel */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <Heart size={20} className="text-pink-500" />
                    Wishlist to Purchase Funnel
                </h3>
                <div className="flex flex-col md:flex-row items-center justify-between px-4 md:px-10 gap-6">
                    <div className="text-center">
                        <p className="text-4xl font-black text-pink-500">{wishlistData?.overallConversion.wishlisted}</p>
                        <p className="text-sm text-gray-500 mt-1">Total Items Wishlisted</p>
                    </div>

                    <div className="hidden md:block">
                        <ArrowRight className="text-zinc-700" size={32} />
                    </div>

                    <div className="text-center">
                        <p className="text-4xl font-black text-green-500">{wishlistData?.overallConversion.purchased}</p>
                        <p className="text-sm text-gray-500 mt-1">Purchased Later</p>
                    </div>

                    <div className="h-px w-full md:h-16 md:w-px bg-zinc-800 mx-4"></div>

                    <div className="text-center">
                        <p className="text-4xl font-black text-white">{wishlistData?.overallConversion.rate}%</p>
                        <p className="text-sm text-gray-500 mt-1">Conversion Rate</p>
                    </div>
                </div>
            </div>

            {/* Top Wishlisted Items */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <Heart size={20} className="text-purple-400" />
                    Most Wishlisted Products
                </h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-gray-400">
                                <th className="pb-3">Product</th>
                                <th className="pb-3 text-right">Saves</th>
                                <th className="pb-3 text-right">Bought</th>
                                <th className="pb-3 text-right">Conv. Rate</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800">
                            {wishlistData?.mostWishlisted.map((item, i) => (
                                <tr key={i}>
                                    <td className="py-3 font-medium text-white">{item.name}</td>
                                    <td className="py-3 text-right text-pink-400 font-bold">{item.wishlistCount}</td>
                                    <td className="py-3 text-right">{item.purchaseCount}</td>
                                    <td className="py-3 text-right text-gray-500">{item.conversionRate}%</td>
                                </tr>
                            ))}
                            {wishlistData?.mostWishlisted.length === 0 && (
                                <tr><td colSpan={4} className="text-center py-4 text-gray-500">No wishlist data available</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}
