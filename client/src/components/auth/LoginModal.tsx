import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import axios from 'axios'
import { API_BASE } from '../../config'
import { confirmAuthenticatedUser, fetchCsrfToken } from '../../lib/http'

interface LoginModalProps {
  isOpen: boolean
  onClose: () => void
  onLoginSuccess: (user: any) => void
  onSwitchToRegister: () => void
  onForgotPassword: () => void
}

export default function LoginModal({ isOpen, onClose, onLoginSuccess, onSwitchToRegister, onForgotPassword }: LoginModalProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [tempToken, setTempToken] = useState('')
  const [error, setError] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const resetState = () => {
    setEmail('')
    setPassword('')
    setTwoFactorCode('')
    setTempToken('')
    setError('')
    setInfoMessage('')
    setLoading(false)
  }

  useEffect(() => {
    if (!isOpen) {
      resetState()
    }
  }, [isOpen])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfoMessage('')
    setLoading(true)

    try {
      const response = await axios.post(`${API_BASE}/auth/login`, {
        email,
        password,
      })

      if (response.data.success) {
        if (response.data.requires2FA) {
          setTempToken(response.data.data?.tempToken || '')
          setTwoFactorCode('')
          setPassword('')
          setInfoMessage('Password accepted. Enter your 2FA code to finish signing in.')
          return
        }

        const { user } = response.data.data
        await fetchCsrfToken()
        localStorage.setItem('auth_user', JSON.stringify(user))
        onLoginSuccess(user)
        onClose()
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleTwoFactorVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfoMessage('Confirming your secure session...')
    setLoading(true)

    try {
      const response = await axios.post(`${API_BASE}/auth/2fa/validate`, {
        tempToken,
        code: twoFactorCode,
      })

      if (response.data.success) {
        await fetchCsrfToken()
        const confirmedUser = await confirmAuthenticatedUser()
        localStorage.setItem('auth_user', JSON.stringify(confirmedUser))
        setInfoMessage('Session verified. Loading your account...')
        onLoginSuccess(confirmedUser)
        onClose()
      }
    } catch (err: any) {
      setInfoMessage('')
      setError(err.response?.data?.error || '2FA succeeded, but your session could not be confirmed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6"
            onClick={onClose}
          >
            <div
              className="bg-zinc-900 text-white w-full max-w-md p-8 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={onClose}
                className="absolute top-4 right-4 text-gray-400 hover:text-white"
              >
                <X size={24} />
              </button>

              <h2 className="text-3xl font-black mb-6">
                {tempToken ? 'Two-Factor Verification' : 'Login'}
              </h2>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 mb-6 text-sm"
                >
                  {error}
                </motion.div>
              )}

              {!error && infoMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white/5 border border-white/10 text-gray-200 px-4 py-3 mb-6 text-sm"
                >
                  {infoMessage}
                </motion.div>
              )}

              {tempToken ? (
                <>
                  <p className="mb-6 text-sm text-gray-400">
                    Enter the 6-digit code from your authenticator app to finish signing in.
                  </p>

                  <form onSubmit={handleTwoFactorVerify} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Verification Code</label>
                      <input
                        type="text"
                        value={twoFactorCode}
                        onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        required
                        className="w-full bg-zinc-800 text-white placeholder-gray-400 border border-zinc-700 px-4 py-3 focus:outline-none focus:border-white transition-colors"
                        placeholder="123456"
                      />
                    </div>

                    <motion.button
                      type="submit"
                      disabled={loading || twoFactorCode.length !== 6}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="w-full bg-white text-black py-3 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? 'Verifying...' : 'Verify Code'}
                    </motion.button>
                  </form>

                  <div className="mt-6 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setTempToken('')
                        setTwoFactorCode('')
                        setError('')
                        setInfoMessage('')
                      }}
                      className="text-sm text-gray-400 hover:text-white"
                    >
                      Back to login
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Email</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="w-full bg-zinc-800 text-white placeholder-gray-400 border border-zinc-700 px-4 py-3 focus:outline-none focus:border-white transition-colors"
                        placeholder="your@email.com"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Password</label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className="w-full bg-zinc-800 text-white placeholder-gray-400 border border-zinc-700 px-4 py-3 focus:outline-none focus:border-white transition-colors"
                        placeholder="Password"
                      />
                    </div>

                    <motion.button
                      type="submit"
                      disabled={loading}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="w-full bg-white text-black py-3 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? 'Logging in...' : 'Login'}
                    </motion.button>
                  </form>

                  <div className="mt-6 space-y-3">
                    <p className="text-sm text-gray-400 text-center">
                      <button
                        type="button"
                        onClick={onForgotPassword}
                        className="text-white hover:underline font-medium"
                      >
                        Forgot password?
                      </button>
                    </p>
                    <p className="text-sm text-gray-400 text-center">
                      Don't have an account?{' '}
                      <button
                        type="button"
                        onClick={onSwitchToRegister}
                        className="text-white hover:underline font-medium"
                      >
                        Register
                      </button>
                    </p>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
