import { useState, useEffect } from 'react'
import axios from 'axios'
import { API_BASE } from '../../config'
import {
    Search,
    AlertCircle,
    TrendingUp
} from 'lucide-react'
import { getAdminApiErrorDetails } from '../../utils/adminApi'

interface SearchData {
    topQueries: {
        query: string
        count: number
        avgResults: number
    }[]
    zeroResults: {
        query: string
        count: number
    }[]
}

export default function AnalyticsSearches({ token }: { token: string }) {
    const [data, setData] = useState<SearchData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<{ title: string; message: string } | null>(null)

    useEffect(() => {
        const fetchData = async () => {
            try {
                setError(null)
                const res = await axios.get(`${API_BASE}/analytics/searches`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                if (res.data.success) setData(res.data.data)
            } catch (err) {
                console.error('Failed to fetch search analytics:', err)
                setData(null)
                setError(getAdminApiErrorDetails(err, 'Failed to load search analytics.'))
            } finally {
                setLoading(false)
            }
        }
        fetchData()
    }, [token])

    if (loading) return <div className="text-center py-20 text-gray-400">Loading search data...</div>

    if (error) {
        return (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-6 py-10 text-center">
                <AlertCircle size={48} className="mx-auto mb-4 text-red-300" />
                <p className="text-lg font-semibold text-red-200">{error.title}</p>
                <p className="mt-2 text-sm text-red-100/90">{error.message}</p>
            </div>
        )
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Search Queries */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <TrendingUp size={20} className="text-green-400" />
                    Top Search Queries
                </h3>
                <p className="text-sm text-gray-500 mb-4">What customers are looking for most often.</p>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-gray-400">
                                <th className="pb-3">Query</th>
                                <th className="pb-3 text-right">Searches</th>
                                <th className="pb-3 text-right">Avg Results</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800">
                            {data?.topQueries.map((q, i) => (
                                <tr key={i}>
                                    <td className="py-3 font-medium text-white">"{q.query}"</td>
                                    <td className="py-3 text-right text-green-400 font-bold">{q.count}</td>
                                    <td className="py-3 text-right text-gray-500">{q.avgResults}</td>
                                </tr>
                            ))}
                            {data?.topQueries.length === 0 && (
                                <tr><td colSpan={3} className="text-center py-4 text-gray-500">No search data yet</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Zero Result Searches */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <AlertCircle size={20} className="text-red-400" />
                    Zero Result Searches
                </h3>
                <p className="text-sm text-gray-500 mb-4">
                    Products visitors searched for but didn't find.
                    <span className="text-white font-medium ml-1">Opportunity to stock these!</span>
                </p>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-gray-400">
                                <th className="pb-3">Missing Product API</th>
                                <th className="pb-3 text-right">Attempts</th>
                                <th className="pb-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800">
                            {data?.zeroResults.map((q, i) => (
                                <tr key={i}>
                                    <td className="py-3 font-medium text-red-300">"{q.query}"</td>
                                    <td className="py-3 text-right font-bold">{q.count}</td>
                                    <td className="py-3 text-right">
                                        <span className="text-xs bg-zinc-800 text-gray-400 px-2 py-1 rounded">Consider Stocking</span>
                                    </td>
                                </tr>
                            ))}
                            {data?.zeroResults.length === 0 && (
                                <tr><td colSpan={3} className="text-center py-4 text-gray-500">No missed searches!</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}
