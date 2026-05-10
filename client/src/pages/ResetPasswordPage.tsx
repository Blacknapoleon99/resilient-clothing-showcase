import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import { API_BASE } from '../config'

export default function ResetPasswordPage() {
    const navigate = useNavigate()
    const location = useLocation()
    const [token, setToken] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState(false)
    const [verifying, setVerifying] = useState(true)

    useEffect(() => {
        const params = new URLSearchParams(location.search)
        const t = params.get('token')
        if (!t) {
            navigate('/')
            return
        }
        setToken(t)

        // Verify token
        const verifyToken = async () => {
            try {
                const res = await axios.get(`${API_BASE}/password-reset/verify/${t}`)
                if (!res.data.success) {
                    setError('Invalid or expired reset link')
                }
            } catch {
                setError('Invalid or expired reset link')
            } finally {
                setVerifying(false)
            }
        }
        verifyToken()
    }, [location, navigate])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (password !== confirmPassword) {
            setError('Passwords do not match')
            return
        }
        if (password.length < 8) {
            setError('Password must be at least 8 characters')
            return
        }

        setError('')
        setLoading(true)

        try {
            const res = await axios.post(`${API_BASE}/password-reset/reset`, {
                token,
                password,
            })

            if (res.data.success) {
                setSuccess(true)
                setTimeout(() => navigate('/'), 3000)
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to reset password')
        } finally {
            setLoading(false)
        }
    }

    if (verifying) {
        return (
            <div className="min-h-screen bg-black text-white flex items-center justify-center">
                <p className="text-xl tracking-widest font-black animate-pulse">VERIFYING LINK...</p>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
            <div className="w-full max-w-md">
                <div className="text-center mb-12">
                    <h1 className="text-4xl font-black tracking-tighter mb-2">RESILIENT</h1>
                    <p className="text-gray-500 text-sm tracking-widest">RESET YOUR PASSWORD</p>
                </div>

                {success ? (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-green-500/10 border border-green-500 p-8 text-center"
                    >
                        <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-8 h-8 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-bold mb-2">Success</h2>
                        <p className="text-gray-400">Your password has been reset. Redirecting to login...</p>
                    </motion.div>
                ) : (
                    <div className="bg-zinc-900 border border-zinc-800 p-8">
                        {error && (
                            <div className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 mb-6 text-sm">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div>
                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                                    New Password
                                </label>
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    placeholder="--------"
                                    className="w-full bg-black border border-zinc-700 px-4 py-3 focus:outline-none focus:border-white transition-colors"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                                    Confirm Password
                                </label>
                                <input
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    required
                                    placeholder="--------"
                                    className="w-full bg-black border border-zinc-700 px-4 py-3 focus:outline-none focus:border-white transition-colors"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-white text-black py-4 font-bold tracking-widest hover:bg-gray-200 transition-colors disabled:opacity-50"
                            >
                                {loading ? 'RESETTING...' : 'RESET PASSWORD'}
                            </button>
                        </form>
                    </div>
                )}
            </div>
        </div>
    )
}
