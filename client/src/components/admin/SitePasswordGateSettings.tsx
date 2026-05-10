import { useEffect, useState } from 'react'
import axios from 'axios'
import { API_BASE } from '../../config'
import { AlertTriangle, CheckCircle, Loader2, Lock, Unlock } from 'lucide-react'

interface SitePasswordGateSettingsProps {
  token: string
  onChange: (enabled: boolean) => void
}

type SitePasswordGateResponse = {
  enabled: boolean
  source: 'default' | 'database'
  updatedAt: string | null
  updatedBy: string | null
}

export default function SitePasswordGateSettings({ token, onChange }: SitePasswordGateSettingsProps) {
  const [loading, setLoading] = useState(true)
  const [enabled, setEnabled] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [source, setSource] = useState<'default' | 'database'>('default')

  useEffect(() => {
    let cancelled = false

    const loadState = async () => {
      try {
        setLoading(true)
        const response = await axios.get(`${API_BASE}/site-settings/password-gate`)
        if (!response.data?.success) {
          throw new Error('Failed to load site password gate state')
        }

        const data = response.data.data as SitePasswordGateResponse
        if (cancelled) return

        setEnabled(Boolean(data.enabled))
        setSource(data.source || 'default')
      } catch (err) {
        if (!cancelled) {
          setError('Failed to load password gate state')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadState()

    return () => {
      cancelled = true
    }
  }, [])

  const handleToggle = async () => {
    try {
      setSaving(true)
      setError(null)
      setSuccess(null)

      const nextEnabled = !enabled
      const response = await axios.put(`${API_BASE}/site-settings/password-gate`, {
        enabled: nextEnabled,
      }, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.data?.success) {
        throw new Error('Failed to update site password gate state')
      }

      const data = response.data.data as SitePasswordGateResponse
      const nextState = Boolean(data.enabled)
      setEnabled(nextState)
      setSource(data.source || 'database')
      onChange(nextState)
      setSuccess(nextState ? 'The public site now requires the launch password.' : 'The public site is open and does not require a password.')
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update site password gate state')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-lg mb-6">
      <div className="flex items-center justify-between gap-6">
        <div>
          <h4 className="text-lg font-semibold mb-2">Public Password Gate</h4>
          <p className="text-sm text-gray-400">
            Turn the launch password on or off for the public site without redeploying.
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggle}
          disabled={loading || saving}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
            enabled ? 'bg-red-500 text-white hover:bg-red-400' : 'bg-green-500 text-white hover:bg-green-400'
          }`}
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : enabled ? <Lock size={16} /> : <Unlock size={16} />}
          {enabled ? 'Disable Gate' : 'Enable Gate'}
        </button>
      </div>

      <div className="mt-4 flex items-center gap-3 text-sm">
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold ${
          enabled ? 'bg-red-500/10 text-red-400' : 'bg-green-500/10 text-green-400'
        }`}>
          {enabled ? 'Locked' : 'Open'}
        </span>
        <span className="text-gray-400">
          Source: {source === 'database' ? 'saved site setting' : 'default launch setting'}
        </span>
      </div>

      {success && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-green-500/20 bg-green-500/10 px-4 py-3 text-sm text-green-400">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}
    </div>
  )
}
