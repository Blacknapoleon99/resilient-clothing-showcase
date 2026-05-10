import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../config'
import { X, Mail, CheckCircle, Loader2 } from 'lucide-react'

interface WaitlistModalProps {
    isOpen: boolean
    onClose: () => void
    source?: 'website' | 'product_page' | 'checkout'
}

export default function WaitlistModal({ isOpen, onClose, source = 'website' }: WaitlistModalProps) {
    const [email, setEmail] = useState('')
    const [loading, setLoading] = useState(false)
    const [success, setSuccess] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        if (!isOpen) {
            setEmail('')
            setLoading(false)
            setSuccess(false)
            setError(null)
        }
    }, [isOpen])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!email) {
            setError('Please enter your email')
            return
        }

        try {
            setLoading(true)
            setError(null)

            const res = await axios.post(`${API_BASE}/waitlist/join`, {
                email,
                source
            })

            if (res.data.success) {
                setSuccess(true)
                setEmail('')
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to join waitlist')
        } finally {
            setLoading(false)
        }
    }

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.96, y: 24 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 24 }}
                        transition={{ duration: 0.24, ease: 'easeOut' }}
                        className="relative w-full max-w-lg overflow-hidden rounded-[12px] border border-black/10 bg-zinc-50 p-8 text-black shadow-[0_35px_120px_rgba(0,0,0,0.55)]"
                    >
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/[0.04] to-transparent" />

                        <button
                            onClick={onClose}
                            className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white/80 text-black/65 transition-colors hover:text-black"
                        >
                            <X size={18} />
                        </button>

                        {!success ? (
                            <>
                                <div className="mb-8 text-center">
                                    <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-black text-white">
                                        <Mail size={26} />
                                    </div>
                                    <p className="text-[11px] uppercase tracking-[0.32em] text-black/45">Early Access</p>
                                    <h2 className="mt-3 text-4xl font-black tracking-tight">Join The List</h2>
                                    <p className="mx-auto mt-4 max-w-md text-[15px] leading-7 text-black/65">
                                        Get first-look drop alerts, early access emails, and launch reminders before the public rollout.
                                    </p>
                                </div>

                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="Email address"
                                        className="w-full rounded-[8px] border border-black/15 bg-white px-6 py-4 text-lg text-black placeholder:text-black/35 focus:border-black/35 focus:outline-none transition-colors"
                                        disabled={loading}
                                        autoFocus
                                    />

                                    {error && (
                                        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                                            {error}
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={loading || !email.trim()}
                                        className="flex w-full items-center justify-center gap-2 rounded-[8px] bg-black px-6 py-4 text-sm font-bold uppercase tracking-[0.28em] text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-black/45"
                                    >
                                        {loading ? (
                                            <>
                                                <Loader2 size={18} className="animate-spin" />
                                                Joining
                                            </>
                                        ) : (
                                            'Join The Waitlist'
                                        )}
                                    </button>
                                </form>

                                <p className="mt-4 text-center text-xs leading-6 text-black/45">
                                    Email only for now. We'll use it for early access updates, drop reminders, and launch news.
                                </p>
                            </>
                        ) : (
                            <div className="py-6 text-center">
                                <motion.div
                                    initial={{ scale: 0.88, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    transition={{ duration: 0.24, ease: 'easeOut' }}
                                    className="mx-auto mb-5 inline-flex h-20 w-20 items-center justify-center rounded-full bg-black text-white"
                                >
                                    <CheckCircle size={40} />
                                </motion.div>
                                <p className="text-[11px] uppercase tracking-[0.32em] text-black/45">Confirmed</p>
                                <h3 className="mt-3 text-3xl font-black tracking-tight">You're On The List</h3>
                                <p className="mx-auto mt-4 max-w-sm text-[15px] leading-7 text-black/65">
                                    You're in. Watch your inbox for launch updates and early access details from RESILIENT.
                                </p>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="mt-6 inline-flex items-center justify-center rounded-[8px] border border-black/15 px-6 py-3 text-xs font-bold uppercase tracking-[0.28em] text-black transition-colors hover:border-black/30 hover:bg-white"
                                >
                                    Close
                                </button>
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    )
}
