import { useState } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../config'
import { confirmAuthenticatedUser, fetchCsrfToken } from '../lib/http'

interface AdminLoginProps {
  onLoginSuccess: (user: any) => void
}

export default function AdminLogin({ onLoginSuccess }: AdminLoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [tempToken, setTempToken] = useState('')
  const [error, setError] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [loading, setLoading] = useState(false)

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

        if (user.role === 'manager' || user.role === 'super_admin') {
          await fetchCsrfToken()
          localStorage.setItem('auth_user', JSON.stringify(user))
          onLoginSuccess(user)
        } else {
          setError('Access denied. Admin privileges required.')
        }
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
        if (confirmedUser.role === 'manager' || confirmedUser.role === 'super_admin') {
          localStorage.setItem('auth_user', JSON.stringify(confirmedUser))
          setInfoMessage('Session verified. Loading dashboard...')
          onLoginSuccess(confirmedUser)
        } else {
          setInfoMessage('')
          setError('Access denied. Admin privileges required.')
        }
      }
    } catch (err: any) {
      setInfoMessage('')
      setError(err.response?.data?.error || '2FA succeeded, but your session could not be confirmed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <h1 className="text-4xl font-black mb-2">RESILIENT</h1>
          <p className="text-gray-400">Admin Dashboard</p>
        </div>

        <div className="bg-zinc-900 p-8 border border-zinc-800">
          <h2 className="text-2xl font-bold mb-6">
            {tempToken ? 'Verify 2FA' : 'Login'}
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
              <p className="text-sm text-gray-400 mb-6">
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
                    className="w-full bg-black border border-zinc-800 px-4 py-3 focus:outline-none focus:border-white transition-colors"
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

              <button
                type="button"
                onClick={() => {
                  setTempToken('')
                  setTwoFactorCode('')
                  setError('')
                  setInfoMessage('')
                }}
                className="mt-6 w-full text-sm text-gray-400 hover:text-white"
              >
                Back to login
              </button>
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
                    className="w-full bg-black border border-zinc-800 px-4 py-3 focus:outline-none focus:border-white transition-colors"
                    placeholder="admin@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full bg-black border border-zinc-800 px-4 py-3 focus:outline-none focus:border-white transition-colors"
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

              <p className="text-sm text-gray-400 mt-6 text-center">
                Admin access only. Unauthorized access is prohibited.
              </p>
            </>
          )}
        </div>
      </motion.div>
    </div>
  )
}
