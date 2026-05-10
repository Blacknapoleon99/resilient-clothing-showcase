import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../../config'
import { RotateCcw, Check, X, Clock, Package, MessageSquare } from 'lucide-react'

interface ReturnRequest {
    id: string
    order_id: string
    order_number: string
    email: string
    reason: string
    notes?: string
    status: 'pending' | 'approved' | 'rejected' | 'completed'
    admin_notes?: string
    items?: string
    total_amount?: number
    created_at: string
    updated_at?: string
}

interface Counts {
    total: number
    pending: number
    approved: number
    rejected: number
    completed: number
}

export default function ReturnsManager({ token }: { token: string }) {
    const [returns, setReturns] = useState<ReturnRequest[]>([])
    const [counts, setCounts] = useState<Counts>({ total: 0, pending: 0, approved: 0, rejected: 0, completed: 0 })
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'completed'>('all')
    const [expandedId, setExpandedId] = useState<string | null>(null)
    const [adminNotes, setAdminNotes] = useState<Record<string, string>>({})
    const [updating, setUpdating] = useState<string | null>(null)

    useEffect(() => {
        fetchReturns()
    }, [filter])

    const fetchReturns = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/returns/admin?status=${filter}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setReturns(res.data.data)
                setCounts(res.data.counts)
            }
        } catch (err) {
            console.error('Failed to fetch returns:', err)
        } finally {
            setLoading(false)
        }
    }

    const updateReturn = async (id: string, status: string) => {
        try {
            setUpdating(id)
            await axios.put(`${API_BASE}/returns/${id}`, {
                status,
                adminNotes: adminNotes[id] || null
            }, {
                headers: { Authorization: `Bearer ${token}` }
            })
            await fetchReturns()
            setExpandedId(null)
        } catch (err) {
            console.error('Failed to update return:', err)
            alert('Failed to update return request')
        } finally {
            setUpdating(null)
        }
    }

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'pending': return 'text-yellow-400 bg-yellow-400/10'
            case 'approved': return 'text-green-400 bg-green-400/10'
            case 'rejected': return 'text-red-400 bg-red-400/10'
            case 'completed': return 'text-blue-400 bg-blue-400/10'
            default: return 'text-gray-400 bg-gray-400/10'
        }
    }

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'pending': return <Clock size={16} />
            case 'approved': return <Check size={16} />
            case 'rejected': return <X size={16} />
            case 'completed': return <Package size={16} />
            default: return <RotateCcw size={16} />
        }
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-8">
                <h2 className="text-4xl font-black">Returns</h2>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-5 gap-4 mb-8">
                {[
                    { key: 'all', label: 'All', count: counts.total, color: 'text-white' },
                    { key: 'pending', label: 'Pending', count: counts.pending, color: 'text-yellow-400' },
                    { key: 'approved', label: 'Approved', count: counts.approved, color: 'text-green-400' },
                    { key: 'rejected', label: 'Rejected', count: counts.rejected, color: 'text-red-400' },
                    { key: 'completed', label: 'Completed', count: counts.completed, color: 'text-blue-400' },
                ].map(stat => (
                    <button
                        key={stat.key}
                        onClick={() => setFilter(stat.key as any)}
                        className={`bg-zinc-900 p-4 border transition-colors text-left ${filter === stat.key ? 'border-white' : 'border-zinc-800 hover:border-zinc-700'
                            }`}
                    >
                        <div className={`text-sm ${stat.color}`}>{stat.label}</div>
                        <div className={`text-2xl font-bold ${stat.color}`}>{stat.count}</div>
                    </button>
                ))}
            </div>

            {/* Returns List */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
            ) : returns.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                    <RotateCcw size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No {filter !== 'all' ? filter : ''} return requests</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {returns.map(ret => (
                        <motion.div
                            key={ret.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="bg-zinc-900 border border-zinc-800"
                        >
                            {/* Header */}
                            <div
                                className="p-4 flex items-center gap-4 cursor-pointer hover:bg-zinc-800/50"
                                onClick={() => setExpandedId(expandedId === ret.id ? null : ret.id)}
                            >
                                <div className="flex-1 grid grid-cols-4 gap-4 items-center">
                                    <div>
                                        <div className="text-xs text-gray-400">Order</div>
                                        <div className="font-bold">{ret.order_number}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-gray-400">Email</div>
                                        <div className="text-sm truncate">{ret.email}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-gray-400">Date</div>
                                        <div className="text-sm">{new Date(ret.created_at).toLocaleDateString()}</div>
                                    </div>
                                    <div>
                                        <span className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 ${getStatusColor(ret.status)}`}>
                                            {getStatusIcon(ret.status)} {ret.status.toUpperCase()}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Expanded */}
                            {expandedId === ret.id && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    className="border-t border-zinc-800 p-4"
                                >
                                    <div className="grid grid-cols-2 gap-6">
                                        <div className="space-y-4">
                                            <div>
                                                <h4 className="text-sm font-bold text-gray-400 mb-2">REASON</h4>
                                                <div className="bg-zinc-800 p-3 rounded">{ret.reason}</div>
                                            </div>
                                            {ret.notes && (
                                                <div>
                                                    <h4 className="text-sm font-bold text-gray-400 mb-2">CUSTOMER NOTES</h4>
                                                    <div className="bg-zinc-800 p-3 rounded text-gray-300">{ret.notes}</div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="space-y-4">
                                            <div>
                                                <h4 className="text-sm font-bold text-gray-400 mb-2 flex items-center gap-1">
                                                    <MessageSquare size={14} /> ADMIN NOTES
                                                </h4>
                                                <textarea
                                                    placeholder="Internal notes..."
                                                    rows={3}
                                                    value={adminNotes[ret.id] ?? (ret.admin_notes || '')}
                                                    onChange={(e) => setAdminNotes({ ...adminNotes, [ret.id]: e.target.value })}
                                                    className="w-full bg-zinc-800 border border-zinc-700 rounded px-3 py-2 text-sm resize-none"
                                                />
                                            </div>

                                            {ret.status === 'pending' && (
                                                <div className="flex gap-3">
                                                    <button
                                                        onClick={() => updateReturn(ret.id, 'approved')}
                                                        disabled={updating === ret.id}
                                                        className="flex-1 py-2 bg-green-600 text-white font-bold rounded hover:bg-green-500 flex items-center justify-center gap-2"
                                                    >
                                                        <Check size={16} /> Approve
                                                    </button>
                                                    <button
                                                        onClick={() => updateReturn(ret.id, 'rejected')}
                                                        disabled={updating === ret.id}
                                                        className="flex-1 py-2 bg-red-600 text-white font-bold rounded hover:bg-red-500 flex items-center justify-center gap-2"
                                                    >
                                                        <X size={16} /> Reject
                                                    </button>
                                                </div>
                                            )}

                                            {ret.status === 'approved' && (
                                                <button
                                                    onClick={() => updateReturn(ret.id, 'completed')}
                                                    disabled={updating === ret.id}
                                                    className="w-full py-2 bg-blue-600 text-white font-bold rounded hover:bg-blue-500 flex items-center justify-center gap-2"
                                                >
                                                    <Package size={16} /> Mark Complete (Refund handled externally)
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    )
}
