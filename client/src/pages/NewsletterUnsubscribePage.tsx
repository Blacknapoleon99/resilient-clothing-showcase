import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { API_BASE } from '../config'

type UnsubscribeState = 'loading' | 'success' | 'error'

export default function NewsletterUnsubscribePage() {
  const token = useMemo(() => new URLSearchParams(window.location.search).get('token') || '', [])
  const [state, setState] = useState<UnsubscribeState>(token ? 'loading' : 'error')
  const [message, setMessage] = useState(token ? 'Processing your unsubscribe request...' : 'Missing unsubscribe token.')

  useEffect(() => {
    if (!token) {
      return
    }

    const unsubscribe = async () => {
      try {
        const response = await axios.post(`${API_BASE}/newsletter/unsubscribe`, { token })
        if (response.data?.success) {
          setState('success')
          setMessage(response.data.message || 'You have been unsubscribed.')
          return
        }

        setState('error')
        setMessage(response.data?.error || 'Failed to unsubscribe.')
      } catch (error: any) {
        setState('error')
        setMessage(error.response?.data?.error || 'Failed to unsubscribe.')
      }
    }

    void unsubscribe()
  }, [token])

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="w-full max-w-lg border border-zinc-800 bg-zinc-950 p-10 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-zinc-500 mb-4">Newsletter</p>
        <h1 className="text-3xl font-black mb-4">
          {state === 'loading' ? 'Updating Subscription' : state === 'success' ? 'Unsubscribed' : 'Unsubscribe Failed'}
        </h1>
        <p className="text-zinc-300 mb-8">{message}</p>
        <a
          href="/"
          className="inline-flex items-center justify-center border border-white px-6 py-3 text-sm font-bold uppercase tracking-[0.2em] hover:bg-white hover:text-black transition-colors"
        >
          Return to Store
        </a>
      </div>
    </div>
  )
}
