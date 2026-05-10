import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../../config'
import { Shield, ShieldCheck, ShieldOff, Smartphone, Key, Loader2, CheckCircle, AlertTriangle, Copy, Check } from 'lucide-react'

interface TwoFactorSettingsProps {
    token: string
    userRole: string
}

export default function TwoFactorSettings({ token, userRole }: TwoFactorSettingsProps) {
    const [loading, setLoading] = useState(true)
    const [enabled, setEnabled] = useState(false)
    const [available, setAvailable] = useState(false)
    const [setupMode, setSetupMode] = useState(false)
    const [disableMode, setDisableMode] = useState(false)
    const [qrCode, setQrCode] = useState<string | null>(null)
    const [secret, setSecret] = useState<string | null>(null)
    const [code, setCode] = useState('')
    const [password, setPassword] = useState('')
    const [processing, setProcessing] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)

    useEffect(() => {
        fetchStatus()
    }, [])

    const fetchStatus = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/auth/2fa/status`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setEnabled(res.data.data.enabled)
                setAvailable(res.data.data.available)
            }
        } catch (err) {
            console.error('Failed to fetch 2FA status:', err)
        } finally {
            setLoading(false)
        }
    }

    const startSetup = async () => {
        try {
            setProcessing(true)
            setError(null)
            const res = await axios.post(`${API_BASE}/auth/2fa/setup`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setQrCode(res.data.data.qrCode)
                setSecret(res.data.data.secret)
                setSetupMode(true)
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to start setup')
        } finally {
            setProcessing(false)
        }
    }

    const verifyAndEnable = async () => {
        if (!code || code.length !== 6) {
            setError('Please enter a 6-digit code')
            return
        }

        try {
            setProcessing(true)
            setError(null)
            const res = await axios.post(`${API_BASE}/auth/2fa/verify`, { code }, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setSuccess('2FA has been enabled successfully!')
                setEnabled(true)
                setSetupMode(false)
                setQrCode(null)
                setSecret(null)
                setCode('')
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Invalid verification code')
        } finally {
            setProcessing(false)
        }
    }

    const disableTwoFactor = async () => {
        if (!password) {
            setError('Password is required')
            return
        }
        if (enabled && !code) {
            setError('2FA code is required')
            return
        }

        try {
            setProcessing(true)
            setError(null)
            const res = await axios.post(`${API_BASE}/auth/2fa/disable`, { password, code }, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setSuccess('2FA has been disabled')
                setEnabled(false)
                setDisableMode(false)
                setPassword('')
                setCode('')
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to disable 2FA')
        } finally {
            setProcessing(false)
        }
    }

    const copySecret = () => {
        if (secret) {
            navigator.clipboard.writeText(secret)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        }
    }

    const cancelSetup = () => {
        setSetupMode(false)
        setDisableMode(false)
        setQrCode(null)
        setSecret(null)
        setCode('')
        setPassword('')
        setError(null)
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 size={32} className="animate-spin text-gray-400" />
            </div>
        )
    }

    if (!available) {
        return (
            <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-lg">
                <div className="flex items-center gap-3 text-gray-400">
                    <ShieldOff size={24} />
                    <p>Two-factor authentication is only available for admin accounts.</p>
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-lg ${enabled ? 'bg-green-500/10' : 'bg-zinc-800'}`}>
                        {enabled ? <ShieldCheck size={24} className="text-green-400" /> : <Shield size={24} className="text-gray-400" />}
                    </div>
                    <div>
                        <h3 className="text-xl font-bold">Two-Factor Authentication</h3>
                        <p className="text-sm text-gray-400">
                            {enabled ? 'Your account is protected with 2FA' : 'Add an extra layer of security to your account'}
                        </p>
                    </div>
                </div>
                <div className={`px-3 py-1 rounded-full text-sm font-medium ${enabled ? 'bg-green-500/10 text-green-400' : 'bg-zinc-700 text-gray-400'}`}>
                    {enabled ? 'Enabled' : 'Disabled'}
                </div>
            </div>

            {/* Success Message */}
            <AnimatePresence>
                {success && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center gap-2 bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-3 rounded-lg"
                    >
                        <CheckCircle size={18} />
                        {success}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Error Message */}
            <AnimatePresence>
                {error && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg"
                    >
                        <AlertTriangle size={18} />
                        {error}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Main Card */}
            <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-lg">
                {!setupMode && !disableMode ? (
                    // Default View
                    <div className="space-y-6">
                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-zinc-800 rounded-lg">
                                <Smartphone size={24} className="text-gray-400" />
                            </div>
                            <div className="flex-1">
                                <h4 className="font-semibold mb-1">Authenticator App</h4>
                                <p className="text-sm text-gray-400">
                                    Use an authenticator app like Google Authenticator, Authy, or 1Password to generate verification codes.
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            {enabled ? (
                                <button
                                    onClick={() => setDisableMode(true)}
                                    className="flex items-center gap-2 bg-red-500/10 text-red-400 px-6 py-3 font-bold hover:bg-red-500/20 transition-colors rounded-lg"
                                >
                                    <ShieldOff size={18} />
                                    Disable 2FA
                                </button>
                            ) : (
                                <button
                                    onClick={startSetup}
                                    disabled={processing}
                                    className="flex items-center gap-2 bg-white text-black px-6 py-3 font-bold hover:bg-gray-200 transition-colors rounded-lg disabled:opacity-50"
                                >
                                    {processing ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
                                    Enable 2FA
                                </button>
                            )}
                        </div>
                    </div>
                ) : setupMode ? (
                    // Setup Mode
                    <div className="space-y-6">
                        <div className="text-center">
                            <h4 className="text-lg font-bold mb-2">Scan QR Code</h4>
                            <p className="text-sm text-gray-400 mb-4">
                                Scan this QR code with your authenticator app
                            </p>
                            {qrCode && (
                                <div className="inline-block p-4 bg-white rounded-lg mb-4">
                                    <img src={qrCode} alt="2FA QR Code" className="w-48 h-48" />
                                </div>
                            )}
                        </div>

                        {secret && (
                            <div className="bg-zinc-800 p-4 rounded-lg">
                                <p className="text-sm text-gray-400 mb-2 flex items-center gap-2">
                                    <Key size={14} />
                                    Manual entry code:
                                </p>
                                <div className="flex items-center gap-2">
                                    <code className="flex-1 font-mono text-sm bg-black px-3 py-2 rounded border border-zinc-700 break-all">
                                        {secret}
                                    </code>
                                    <button
                                        onClick={copySecret}
                                        className="p-2 bg-zinc-700 hover:bg-zinc-600 rounded"
                                    >
                                        {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
                                    </button>
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Enter verification code</label>
                            <input
                                type="text"
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="000000"
                                className="w-full bg-black border border-zinc-700 px-4 py-3 rounded-lg text-center text-2xl font-mono tracking-widest"
                                maxLength={6}
                            />
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={cancelSetup}
                                className="flex-1 px-6 py-3 font-bold border border-zinc-700 hover:bg-zinc-800 transition-colors rounded-lg"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={verifyAndEnable}
                                disabled={processing || code.length !== 6}
                                className="flex-1 flex items-center justify-center gap-2 bg-white text-black px-6 py-3 font-bold hover:bg-gray-200 transition-colors rounded-lg disabled:opacity-50"
                            >
                                {processing ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle size={18} />}
                                Verify & Enable
                            </button>
                        </div>
                    </div>
                ) : disableMode ? (
                    // Disable Mode
                    <div className="space-y-6">
                        <div className="text-center">
                            <AlertTriangle size={48} className="mx-auto mb-4 text-yellow-400" />
                            <h4 className="text-lg font-bold mb-2">Disable Two-Factor Authentication</h4>
                            <p className="text-sm text-gray-400">
                                This will remove the extra security layer from your account.
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Current Password</label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                className="w-full bg-black border border-zinc-700 px-4 py-3 rounded-lg"
                            />
                        </div>

                        <div>
                            <label className="block text-sm text-gray-400 mb-2">2FA Code</label>
                            <input
                                type="text"
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="000000"
                                className="w-full bg-black border border-zinc-700 px-4 py-3 rounded-lg text-center text-2xl font-mono tracking-widest"
                                maxLength={6}
                            />
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={cancelSetup}
                                className="flex-1 px-6 py-3 font-bold border border-zinc-700 hover:bg-zinc-800 transition-colors rounded-lg"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={disableTwoFactor}
                                disabled={processing || !password || !code}
                                className="flex-1 flex items-center justify-center gap-2 bg-red-500 text-white px-6 py-3 font-bold hover:bg-red-600 transition-colors rounded-lg disabled:opacity-50"
                            >
                                {processing ? <Loader2 size={18} className="animate-spin" /> : <ShieldOff size={18} />}
                                Disable 2FA
                            </button>
                        </div>
                    </div>
                ) : null}
            </div>

            {/* Info Section */}
            {!setupMode && !disableMode && (
                <div className="bg-zinc-900/50 border border-zinc-800 p-4 rounded-lg">
                    <h5 className="font-semibold mb-2 text-sm">How it works</h5>
                    <ul className="text-sm text-gray-400 space-y-1">
                        <li>- When you enable 2FA, you'll need to enter a code from your authenticator app each time you log in</li>
                        <li>- This protects your admin account even if your password is compromised</li>
                        <li>- Keep your backup codes in a safe place in case you lose access to your authenticator app</li>
                    </ul>
                </div>
            )}
        </div>
    )
}
