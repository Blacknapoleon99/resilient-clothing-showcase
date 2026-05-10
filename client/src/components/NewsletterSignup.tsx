import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../config'

interface NewsletterSignupProps {
    variant?: 'footer' | 'popup' | 'inline'
    className?: string
}

export default function NewsletterSignup({ variant = 'footer', className = '' }: NewsletterSignupProps) {
    const [email, setEmail] = useState('')
    const [firstName, setFirstName] = useState('')
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
    const [message, setMessage] = useState('')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!email.trim()) {
            setStatus('error')
            setMessage('Please enter your email')
            return
        }

        setStatus('loading')

        try {
            const res = await axios.post(`${API_BASE}/newsletter/subscribe`, {
                email: email.trim(),
                firstName: firstName.trim() || undefined,
                source: variant,
            })

            console.log('Newsletter subscribe response:', res.data)
            if (res.data.success) {
                setStatus('success')
                setMessage(res.data.message || 'Successfully subscribed!')
                if (!res.data.alreadySubscribed) {
                    setEmail('')
                    setFirstName('')
                }
            } else {
                console.error('Newsletter subscribe failed:', res.data)
                setStatus('error')
                setMessage(res.data.error || 'Something went wrong')
            }
        } catch (err: any) {
            console.error('Newsletter subscribe error:', err.response || err)
            setStatus('error')
            setMessage(err.response?.data?.error || 'Failed to subscribe')
        }
    }

    // Reset status after a delay
    const resetStatus = () => {
        setTimeout(() => {
            setStatus('idle')
            setMessage('')
        }, 5000)
    }

    if (status === 'success') {
        resetStatus()
    }

    // Footer variant - simple horizontal form
    if (variant === 'footer') {
        return (
            <div className={`${className}`}>
                <h4 className="text-lg font-bold mb-4">STAY RESILIENT</h4>
                <p className="text-sm text-gray-400 mb-4">
                    Subscribe to our newsletter for exclusive drops and updates.
                </p>

                <form onSubmit={handleSubmit} className="space-y-3">
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        className="w-full bg-zinc-800 border border-zinc-700 px-4 py-3 text-sm focus:outline-none focus:border-white transition-colors"
                        disabled={status === 'loading'}
                    />

                    <motion.button
                        whileHover={{ scale: status === 'loading' ? 1 : 1.02 }}
                        whileTap={{ scale: status === 'loading' ? 1 : 0.98 }}
                        type="submit"
                        disabled={status === 'loading'}
                        className={`w-full py-3 font-bold text-sm transition-all ${status === 'loading'
                            ? 'bg-gray-500 text-white cursor-wait'
                            : status === 'success'
                                ? 'bg-green-500 text-white'
                                : status === 'error'
                                    ? 'bg-red-500 text-white'
                                    : 'bg-white text-black hover:bg-gray-200'
                            }`}
                    >
                        {status === 'loading' ? 'SUBSCRIBING...' :
                            status === 'success' ? 'SUBSCRIBED!' :
                                status === 'error' ? 'TRY AGAIN' :
                                    'SUBSCRIBE'}
                    </motion.button>
                </form>

                <AnimatePresence>
                    {message && (
                        <motion.p
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className={`mt-3 text-sm ${status === 'success' ? 'text-green-500' : 'text-red-500'}`}
                        >
                            {message}
                        </motion.p>
                    )}
                </AnimatePresence>
            </div>
        )
    }

    // Inline variant - full width with first name
    if (variant === 'inline') {
        return (
            <div className={`bg-zinc-900 p-8 rounded-lg ${className}`}>
                <div className="text-center mb-6">
                    <h3 className="text-2xl font-black mb-2">JOIN THE COMMUNITY</h3>
                    <p className="text-gray-400">
                        Get exclusive access to new drops, behind-the-scenes content, and special offers.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="First name (optional)"
                        className="bg-zinc-800 border border-zinc-700 px-4 py-3 text-sm focus:outline-none focus:border-white transition-colors"
                        disabled={status === 'loading'}
                    />
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email address"
                        className="bg-zinc-800 border border-zinc-700 px-4 py-3 text-sm focus:outline-none focus:border-white transition-colors"
                        disabled={status === 'loading'}
                        required
                    />
                    <motion.button
                        whileHover={{ scale: status === 'loading' ? 1 : 1.02 }}
                        whileTap={{ scale: status === 'loading' ? 1 : 0.98 }}
                        type="submit"
                        disabled={status === 'loading'}
                        className={`py-3 font-bold text-sm transition-all ${status === 'loading'
                            ? 'bg-gray-500 text-white cursor-wait'
                            : status === 'success'
                                ? 'bg-green-500 text-white'
                                : 'bg-white text-black hover:bg-gray-200'
                            }`}
                    >
                        {status === 'loading' ? 'SUBSCRIBING...' :
                            status === 'success' ? 'SUBSCRIBED!' :
                                'SUBSCRIBE'}
                    </motion.button>
                </form>

                <AnimatePresence>
                    {message && (
                        <motion.p
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className={`mt-4 text-center text-sm ${status === 'success' ? 'text-green-500' : 'text-red-500'}`}
                        >
                            {message}
                        </motion.p>
                    )}
                </AnimatePresence>
            </div>
        )
    }

    return null
}
