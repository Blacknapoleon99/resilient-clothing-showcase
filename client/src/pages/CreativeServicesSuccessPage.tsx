import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { Link, useSearchParams } from 'react-router-dom'
import { API_BASE } from '../config'

type CreativeServiceSummary = {
  requestId: string
  fullName: string
  email: string
  serviceType: string
  depositTier: 'small' | 'medium' | 'large'
  depositAmount: number
  status: 'checkout_created' | 'paid'
  references: Array<{
    id: string
    url: string
    originalName: string
  }>
}

const depositLabels: Record<CreativeServiceSummary['depositTier'], string> = {
  small: 'Small Project',
  medium: 'Medium Project',
  large: 'Large Project',
}

export default function CreativeServicesSuccessPage() {
  const [searchParams] = useSearchParams()
  const sessionId = searchParams.get('session_id')
  const [summary, setSummary] = useState<CreativeServiceSummary | null>(null)
  const [loading, setLoading] = useState(Boolean(sessionId))
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    const fetchSummary = async () => {
      if (!sessionId) {
        setLoading(false)
        setError('Missing Stripe session ID.')
        return
      }

      try {
        const response = await axios.get(`${API_BASE}/service-requests/checkout/${sessionId}`)
        if (!cancelled) {
          if (response.data?.success && response.data?.data) {
            setSummary(response.data.data)
          } else {
            setError(response.data?.error || 'Failed to load deposit summary.')
          }
        }
      } catch (requestError: any) {
        if (!cancelled) {
          setError(requestError.response?.data?.error || 'Failed to load deposit summary.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void fetchSummary()

    return () => {
      cancelled = true
    }
  }, [sessionId])

  const statusLabel = useMemo(() => {
    if (!summary) return 'Processing'
    return summary.status === 'paid' ? 'Deposit Paid' : 'Payment Processing'
  }, [summary])

  return (
    <div className="min-h-screen bg-black px-5 py-10 text-white sm:px-8">
      <div className="mx-auto max-w-3xl border border-white/10 bg-zinc-950 p-6 sm:p-10">
        <img src="/logo-text.png" alt="RESILIENT" className="mb-8 h-10 w-auto object-contain" />

        {loading && (
          <div className="flex min-h-[300px] items-center justify-center">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              className="h-12 w-12 rounded-full border-4 border-white border-t-transparent"
            />
          </div>
        )}

        {!loading && error && (
          <div className="space-y-6">
            <div className="border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-200">{error}</div>
            <Link
              to="/creative-services"
              className="inline-flex items-center justify-center border border-white px-5 py-3 text-xs font-bold uppercase tracking-[0.24em] text-white transition-colors hover:bg-white hover:text-black"
            >
              Back To Creative Services
            </Link>
          </div>
        )}

        {!loading && summary && (
          <div className="space-y-8">
            <div className="space-y-4 border-b border-white/10 pb-8">
              <p className="text-[11px] uppercase tracking-[0.38em] text-zinc-500">Creative Deposit</p>
              <h1 className="text-4xl font-black uppercase tracking-tight">Request received.</h1>
              <p className="max-w-2xl text-sm leading-7 text-zinc-300 sm:text-base">
                {summary.status === 'paid'
                  ? 'Your deposit has been paid. A confirmation email has been sent and the project intake is now in the admin queue.'
                  : 'Stripe has the checkout session, but the payment status has not been confirmed yet. Refresh in a moment if this page does not update.'}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="border border-white/10 bg-white/[0.03] p-4">
                <p className="text-[11px] uppercase tracking-[0.24em] text-zinc-500">Status</p>
                <p className="mt-3 text-xl font-black">{statusLabel}</p>
              </div>
              <div className="border border-white/10 bg-white/[0.03] p-4">
                <p className="text-[11px] uppercase tracking-[0.24em] text-zinc-500">Tier</p>
                <p className="mt-3 text-xl font-black">{depositLabels[summary.depositTier]}</p>
              </div>
              <div className="border border-white/10 bg-white/[0.03] p-4">
                <p className="text-[11px] uppercase tracking-[0.24em] text-zinc-500">Amount</p>
                <p className="mt-3 text-xl font-black">${summary.depositAmount.toLocaleString()} USD</p>
              </div>
            </div>

            <div className="grid gap-6 border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-zinc-500">Primary Contact</p>
                <p className="mt-3 text-lg font-semibold">{summary.fullName}</p>
                <p className="mt-2 text-sm text-zinc-400">{summary.email}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-zinc-500">Request ID</p>
                <p className="mt-3 break-all text-sm text-zinc-300">{summary.requestId}</p>
                <p className="mt-4 text-[11px] uppercase tracking-[0.24em] text-zinc-500">Service Type</p>
                <p className="mt-2 text-sm text-zinc-300">{summary.serviceType.replace(/_/g, ' ')}</p>
              </div>
            </div>

            {summary.references.length > 0 && (
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.28em] text-zinc-500">Uploaded References</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {summary.references.map((reference) => (
                    <a
                      key={reference.id}
                      href={reference.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="border border-white/10 bg-white/[0.03] p-3 transition-colors hover:border-white/40"
                    >
                      <div className="aspect-square overflow-hidden bg-zinc-900">
                        <img src={reference.url} alt={reference.originalName} className="h-full w-full object-cover" />
                      </div>
                      <p className="mt-3 truncate text-sm font-medium">{reference.originalName}</p>
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row">
              <Link
                to="/creative-services"
                className="inline-flex items-center justify-center border border-white px-6 py-3 text-xs font-bold uppercase tracking-[0.24em] text-white transition-colors hover:bg-white hover:text-black"
              >
                Start Another Request
              </Link>
              <a
                href="mailto:support@example.com"
                className="inline-flex items-center justify-center border border-white/15 px-6 py-3 text-xs font-bold uppercase tracking-[0.24em] text-zinc-200 transition-colors hover:border-white/40"
              >
                Contact Directly
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
