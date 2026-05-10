import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Bell, Loader2, CheckCircle } from 'lucide-react'
import axios from 'axios'
import { API_BASE } from '../config'

interface NotifyMeModalProps {
    isOpen: boolean
    onClose: () => void
    productId: string
    productName: string
}

export default function NotifyMeModal({ isOpen, onClose, productId, productName }: NotifyMeModalProps) {
    const [email, setEmail] = useState('')
    const [loading, setLoading] = useState(false)
    const [success, setSuccess] = useState(false)
    const [error, setError] = useState('')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!email.trim()) return

        setLoading(true)
        setError('')

        try {
            const response = await axios.post(`${API_BASE}/stock-notifications/subscribe`, {
                email,
                productId
            })

            if (response.data.success) {
                setSuccess(true)
                setTimeout(() => {
                    onClose()
                    setSuccess(false)
                    setEmail('')
                }, 2000)
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to subscribe. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    const handleClose = () => {
        onClose()
        setEmail('')
        setError('')
        setSuccess(false)
    }

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/80 z-50"
                        onClick={handleClose}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4"
                        onClick={handleClose}
                    >
                        <div
                            className="bg-zinc-900 text-white w-full max-w-md p-6 relative"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <button
                                onClick={handleClose}
                                className="absolute top-4 right-4 text-gray-400 hover:text-white"
                            >
                                <X size={20} />
                            </button>

                            {success ? (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="text-center py-8"
                                >
                                    <CheckCircle size={48} className="text-green-500 mx-auto mb-4" />
                                    <h3 className="text-xl font-bold mb-2">You're on the list!</h3>
                                    <p className="text-gray-400 text-sm">
                                        We'll email you as soon as <span className="text-white font-medium">{productName}</span> is back in stock.
                                    </p>
                                </motion.div>
                            ) : (
                                <>
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="w-10 h-10 bg-blue-500/20 rounded-full flex items-center justify-center">
                                            <Bell size={20} className="text-blue-400" />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold">Get Notified</h3>
                                            <p className="text-gray-400 text-sm">When this item is back in stock</p>
                                        </div>
                                    </div>

                                    <p className="text-white font-medium mb-4 text-sm">
                                        {productName}
                                    </p>

                                    {error && (
                                        <div className="bg-red-500/10 border border-red-500 text-red-500 px-3 py-2 mb-4 text-sm">
                                            {error}
                                        </div>
                                    )}

                                    <form onSubmit={handleSubmit} className="space-y-4">
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="Enter your email"
                                            required
                                            className="w-full bg-black border border-zinc-700 px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-white transition-colors"
                                        />

                                        <button
                                            type="submit"
                                            disabled={loading || !email.trim()}
                                            className="w-full bg-white text-black py-3 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                        >
                                            {loading ? (
                                                <>
                                                    <Loader2 size={18} className="animate-spin" />
                                                    Subscribing...
                                                </>
                                            ) : (
                                                'NOTIFY ME'
                                            )}
                                        </button>
                                    </form>

                                    <p className="text-gray-500 text-xs text-center mt-4">
                                        We'll only email you once when this product is available.
                                    </p>
                                </>
                            )}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    )
}
