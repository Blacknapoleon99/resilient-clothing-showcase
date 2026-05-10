import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import { API_BASE } from '../config'
import { Package, Truck, CheckCircle, Clock, ExternalLink, ArrowLeft, MapPin, Search } from 'lucide-react'

interface TrackingData {
    orderNumber: string
    status: string
    items: Array<{
        name: string
        quantity: number
        price?: number
        size?: string
        color?: string
        image?: string
    }>
    customerName: string | null
    shippingAddress?: {
        city?: string
        state?: string
        country?: string
    }
    trackingNumber?: string
    trackingCarrier?: string
    trackingUrl?: string
    createdAt: string
    shippedAt?: string
    deliveredAt?: string
}

const STATUSES = ['paid', 'processing', 'shipped', 'delivered']

export default function TrackOrder() {
    const { lookup } = useParams<{ lookup: string }>()
    const navigate = useNavigate()
    const location = useLocation()
    const [data, setData] = useState<TrackingData | null>(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [verification, setVerification] = useState(() => {
        const state = location.state as { verification?: string } | null
        return state?.verification || ''
    })
    const [hasSubmittedVerification, setHasSubmittedVerification] = useState(() => Boolean((location.state as { verification?: string } | null)?.verification))

    useEffect(() => {
        if (lookup && hasSubmittedVerification) {
            fetchTracking()
        }
    }, [lookup, hasSubmittedVerification])

    const fetchTracking = async () => {
        const trimmedVerification = verification.trim()
        if (!trimmedVerification) {
            setError('Enter the order email or shipping ZIP/postal code')
            setHasSubmittedVerification(false)
            return
        }

        try {
            setLoading(true)
            setError('')
            const isEmail = trimmedVerification.includes('@')
            const res = await axios.post(`${API_BASE}/orders/track`, {
                lookup,
                ...(isEmail ? { email: trimmedVerification } : { postalCode: trimmedVerification }),
            })
            if (res.data.success) {
                setData(res.data.data)
            } else {
                setError('Order not found')
                setHasSubmittedVerification(false)
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to load tracking info')
            setHasSubmittedVerification(false)
        } finally {
            setLoading(false)
        }
    }

    const handleVerificationSubmit = (event: React.FormEvent) => {
        event.preventDefault()
        setHasSubmittedVerification(true)
    }

    const getStatusIndex = (status: string) => {
        const idx = STATUSES.indexOf(status)
        return idx >= 0 ? idx : 0
    }

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-black text-white flex items-center justify-center">
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} className="w-12 h-12 border-4 border-white border-t-transparent rounded-full" />
            </div>
        )
    }

    if (!hasSubmittedVerification) {
        return (
            <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center px-6">
                <div className="w-full max-w-md">
                    <Package size={64} className="mx-auto mb-4 text-gray-500" />
                    <h1 className="text-3xl font-black mb-2 text-center">Verify Order</h1>
                    <p className="text-gray-400 text-center mb-8">
                        Enter the email or shipping ZIP/postal code used for this order.
                    </p>
                    <form onSubmit={handleVerificationSubmit} className="space-y-4">
                        <input
                            type="text"
                            value={lookup || ''}
                            readOnly
                            className="w-full bg-zinc-950 border border-zinc-800 rounded px-4 py-4 text-center text-lg font-mono uppercase tracking-wider text-zinc-400"
                        />
                        <input
                            type="text"
                            value={verification}
                            onChange={(event) => {
                                setVerification(event.target.value)
                                setError('')
                            }}
                            placeholder="Email or shipping ZIP/postal code"
                            className="w-full bg-zinc-900 border border-zinc-700 rounded px-4 py-4 text-center text-sm focus:border-white focus:outline-none"
                            autoFocus
                        />
                        {error && <p className="text-red-400 text-sm text-center">{error}</p>}
                        <button
                            type="submit"
                            className="w-full py-4 bg-white text-black font-bold hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
                        >
                            <Search size={20} />
                            Track Order
                        </button>
                    </form>
                    <button onClick={() => navigate('/track')} className="mt-6 w-full text-gray-400 hover:text-white text-sm">
                        Try another order
                    </button>
                </div>
            </div>
        )
    }

    if (error || !data) {
        return (
            <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-4">
                <Package size={64} className="text-gray-500" />
                <h1 className="text-2xl font-bold">Order Not Found</h1>
                <p className="text-gray-400">{error || 'Could not find this order'}</p>
                <button onClick={() => navigate('/track')} className="mt-4 px-6 py-3 bg-white text-black font-bold hover:bg-gray-200">
                    Try Another Lookup
                </button>
            </div>
        )
    }

    const statusIdx = getStatusIndex(data.status)

    return (
        <div className="min-h-screen bg-black text-white">
            {/* Header */}
            <header className="fixed top-0 left-0 right-0 z-50 bg-black border-b border-zinc-800">
                <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
                    <button onClick={() => navigate(-1)} className="flex items-center gap-2 hover:text-gray-400">
                        <ArrowLeft size={20} />
                        <span>Back</span>
                    </button>
                    <div className="text-2xl font-black">RESILIENT</div>
                    <div className="w-20" />
                </div>
            </header>

            {/* Main Content */}
            <main className="pt-24 pb-12 px-6">
                <div className="max-w-4xl mx-auto">
                    {/* Order Number */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-12">
                        <div className="text-sm text-gray-400 mb-2">Order Number</div>
                        <div className="text-3xl font-black tracking-wider">{data.orderNumber}</div>
                    </motion.div>

                    {/* Status Timeline */}
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="bg-zinc-900 border border-zinc-800 p-8 mb-8">
                        <div className="flex justify-between items-center mb-8">
                            {STATUSES.map((status, idx) => {
                                const isCompleted = idx <= statusIdx
                                const isCurrent = idx === statusIdx
                                return (
                                    <div key={status} className="flex flex-col items-center gap-2 flex-1">
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isCompleted ? 'bg-green-500' : 'bg-zinc-700'}`}>
                                            {status === 'paid' && <CheckCircle size={20} />}
                                            {status === 'processing' && <Clock size={20} />}
                                            {status === 'shipped' && <Truck size={20} />}
                                            {status === 'delivered' && <MapPin size={20} />}
                                        </div>
                                        <span className={`text-sm font-medium capitalize ${isCurrent ? 'text-white' : isCompleted ? 'text-green-400' : 'text-gray-500'}`}>
                                            {status}
                                        </span>
                                        {idx < STATUSES.length - 1 && (
                                            <div className={`absolute h-1 top-5 ${isCompleted ? 'bg-green-500' : 'bg-zinc-700'}`} style={{ width: '100%', left: '50%' }} />
                                        )}
                                    </div>
                                )
                            })}
                        </div>

                        {/* Timeline dots connector */}
                        <div className="flex mb-8">
                            {STATUSES.slice(0, -1).map((_, idx) => (
                                <div key={idx} className="flex-1 flex items-center">
                                    <div className="w-full flex items-center">
                                        <div className="flex-1" />
                                        <div className={`h-1 flex-1 ${idx < statusIdx ? 'bg-green-500' : 'bg-zinc-700'}`} />
                                        <div className={`h-1 flex-1 ${idx < statusIdx ? 'bg-green-500' : 'bg-zinc-700'}`} />
                                        <div className="flex-1" />
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Tracking Info */}
                        {data.trackingNumber && (
                            <div className="bg-zinc-800 p-4 rounded-lg">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="text-sm text-gray-400 mb-1">Tracking Number</div>
                                        <div className="font-mono text-lg">{data.trackingNumber}</div>
                                        {data.trackingCarrier && <div className="text-sm text-gray-400">{data.trackingCarrier}</div>}
                                    </div>
                                    {data.trackingUrl && (
                                        <a href={data.trackingUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 bg-white text-black font-bold hover:bg-gray-200 transition-colors">
                                            <ExternalLink size={16} />
                                            Track Package
                                        </a>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Dates */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6 text-sm">
                            <div>
                                <div className="text-gray-400">Order Placed</div>
                                <div>{formatDate(data.createdAt)}</div>
                            </div>
                            {data.shippedAt && (
                                <div>
                                    <div className="text-gray-400">Shipped</div>
                                    <div>{formatDate(data.shippedAt)}</div>
                                </div>
                            )}
                            {data.deliveredAt && (
                                <div>
                                    <div className="text-gray-400">Delivered</div>
                                    <div>{formatDate(data.deliveredAt)}</div>
                                </div>
                            )}
                        </div>
                    </motion.div>

                    {/* Items & Shipping */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Items */}
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="bg-zinc-900 border border-zinc-800 p-6">
                            <h3 className="font-bold mb-4">Items</h3>
                            <div className="space-y-4">
                                {data.items.map((item, idx) => (
                                    <div key={idx} className="flex gap-4">
                                        {item.image ? (
                                            <img src={item.image} alt={item.name} className="w-16 h-16 object-cover rounded" />
                                        ) : (
                                            <div className="w-16 h-16 bg-zinc-800 rounded" />
                                        )}
                                        <div>
                                            <div className="font-medium">{item.name}</div>
                                            {(item.color || item.size) && <div className="text-sm text-gray-400">{item.color}{item.color && item.size ? ' / ' : ''}{item.size}</div>}
                                            <div className="text-sm">Qty: {item.quantity}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </motion.div>

                        {/* Destination */}
                        {data.shippingAddress && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="bg-zinc-900 border border-zinc-800 p-6">
                                <h3 className="font-bold mb-4">Destination</h3>
                                <div className="text-gray-300">
                                    {data.customerName && <div>{data.customerName}</div>}
                                    <div>
                                        {[data.shippingAddress.city, data.shippingAddress.state].filter(Boolean).join(', ')}
                                    </div>
                                    <div>{data.shippingAddress.country}</div>
                                </div>
                            </motion.div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    )
}
