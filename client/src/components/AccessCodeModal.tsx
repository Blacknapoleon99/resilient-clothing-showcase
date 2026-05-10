import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../config'
import { X, Key, Lock, Unlock, Loader2, CheckCircle, Sparkles } from 'lucide-react'

interface AccessCodeModalProps {
    isOpen: boolean
    onClose: () => void
    userEmail?: string
    onAccessUnlocked?: (accessType: string) => void
}

export default function AccessCodeModal({ isOpen, onClose, userEmail, onAccessUnlocked }: AccessCodeModalProps) {
    const [code, setCode] = useState('')
    const [loading, setLoading] = useState(false)
    const [success, setSuccess] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [unlockedAccess, setUnlockedAccess] = useState<any>(null)

    useEffect(() => {
        if (isOpen) {
            // Reset state when modal opens
            setCode('')
            setError(null)
            setSuccess(false)
            setUnlockedAccess(null)
        }
    }, [isOpen])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!code || code.length < 3) {
            setError('Please enter an access code')
            return
        }

        try {
            setLoading(true)
            setError(null)

            // Validate the code
            const validateRes = await axios.post(`${API_BASE}/access-codes/validate`, {
                code,
                email: userEmail
            })

            if (!validateRes.data.valid) {
                setError('Invalid access code')
                return
            }

            // If valid and email provided, unlock it
            if (userEmail) {
                const unlockRes = await axios.post(`${API_BASE}/access-codes/unlock`, {
                    code,
                    email: userEmail
                })

                if (unlockRes.data.success) {
                    setSuccess(true)
                    setUnlockedAccess(unlockRes.data.data)

                    // Save to localStorage for guest users
                    const existingCodes = JSON.parse(localStorage.getItem('accessCodes') || '[]')
                    if (!existingCodes.includes(code)) {
                        existingCodes.push(code)
                        localStorage.setItem('accessCodes', JSON.stringify(existingCodes))
                    }

                    // Notify parent component
                    if (onAccessUnlocked) {
                        onAccessUnlocked(unlockRes.data.data.grantsAccessTo)
                    }

                    // Close after 3 seconds
                    setTimeout(() => {
                        onClose()
                    }, 3000)
                }
            } else {
                // Guest user - just validate and save locally
                setSuccess(true)
                setUnlockedAccess(validateRes.data.data)

                const existingCodes = JSON.parse(localStorage.getItem('accessCodes') || '[]')
                if (!existingCodes.includes(code)) {
                    existingCodes.push(code)
                    localStorage.setItem('accessCodes', JSON.stringify(existingCodes))
                }

                if (onAccessUnlocked) {
                    onAccessUnlocked(validateRes.data.data.grantsAccessTo)
                }

                setTimeout(() => {
                    onClose()
                }, 3000)
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Invalid access code')
        } finally {
            setLoading(false)
        }
    }

    if (!isOpen) return null

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                {/* Backdrop */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="absolute inset-0 bg-black/90 backdrop-blur-sm"
                />

                {/* Modal */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="relative w-full max-w-md bg-black border-2 border-white p-8"
                >
                    {/* Close button */}
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
                    >
                        <X size={24} />
                    </button>

                    {!success ? (
                        <>
                            {/* Header */}
                            <div className="text-center mb-6">
                                <motion.div
                                    animate={{ rotate: [0, -10, 10, -10, 0] }}
                                    transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 2 }}
                                    className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full mb-4"
                                >
                                    <Key size={28} className="text-black" />
                                </motion.div>
                                <h2 className="text-3xl font-black mb-2">ENTER ACCESS CODE</h2>
                                <p className="text-gray-400">
                                    Unlock exclusive content, early drops, and members-only products
                                </p>
                            </div>

                            {/* Info boxes */}
                            <div className="mb-6 grid grid-cols-2 gap-2 text-xs">
                                <div className="bg-zinc-900 border border-zinc-700 p-2 text-center">
                                    <Lock size={16} className="mx-auto mb-1 text-gray-500" />
                                    <div className="text-gray-500">Exclusive Access</div>
                                </div>
                                <div className="bg-zinc-900 border border-zinc-700 p-2 text-center">
                                    <Sparkles size={16} className="mx-auto mb-1 text-yellow-400" />
                                    <div className="text-gray-400">Early Drops</div>
                                </div>
                            </div>

                            {/* Form */}
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <input
                                        type="text"
                                        value={code}
                                        onChange={(e) => setCode(e.target.value.trim())}
                                        placeholder="e.g. EARLY_ACCESS_DEMO"
                                        className="w-full bg-zinc-900 border-2 border-white px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-yellow-400 text-center font-mono text-lg tracking-wider uppercase"
                                        disabled={loading}
                                        autoFocus
                                    />
                                </div>

                                {error && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="text-red-400 text-sm text-center bg-red-500/10 border border-red-500/20 p-2">
                                        {error}
                                    </motion.div>
                                )}

                                <button
                                    type="submit"
                                    disabled={loading || !code}
                                    className="w-full bg-white text-black py-3 font-black text-lg hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 size={20} className="animate-spin" />
                                            VALIDATING...
                                        </>
                                    ) : (
                                        <>
                                            <Unlock size={20} />
                                            UNLOCK ACCESS
                                        </>
                                    )}
                                </button>
                            </form>

                            <p className="text-xs text-gray-500 text-center mt-4">
                                Access codes are sent via newsletter to waitlist members
                            </p>
                        </>
                    ) : (
                        /* Success state */
                        <div className="text-center py-8">
                            <motion.div
                                initial={{ scale: 0, rotate: -180 }}
                                animate={{ scale: 1, rotate: 0 }}
                                transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                                className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full mb-4"
                            >
                                <CheckCircle size={40} className="text-black" />
                            </motion.div>
                            <h3 className="text-2xl font-black mb-2">ACCESS UNLOCKED!</h3>
                            {unlockedAccess && (
                                <>
                                    <div className="inline-block bg-yellow-400 text-black px-4 py-1 font-bold text-sm mb-3">
                                        {unlockedAccess.code}
                                    </div>
                                    <p className="text-gray-400 mb-2">
                                        {unlockedAccess.description}
                                    </p>
                                    <p className="text-sm text-green-400">
                                        {unlockedAccess.grantsAccessTo === 'early_access' && 'Early access to new drops'}
                                        {unlockedAccess.grantsAccessTo === 'exclusive_products' && 'Access to exclusive products'}
                                        {unlockedAccess.grantsAccessTo === 'vip_pricing' && 'VIP pricing unlocked'}
                                    </p>
                                </>
                            )}
                        </div>
                    )}
                </motion.div>
            </div>
        </AnimatePresence>
    )
}
