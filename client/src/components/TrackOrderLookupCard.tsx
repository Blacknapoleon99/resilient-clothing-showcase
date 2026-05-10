import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Package, Search } from 'lucide-react'

type Props = {
  onBack?: () => void
  backLabel?: string
}

export default function TrackOrderLookupCard({ onBack, backLabel = 'Back to Store' }: Props) {
  const navigate = useNavigate()
  const [lookup, setLookup] = useState('')
  const [verification, setVerification] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = lookup.trim().toUpperCase()
    if (!trimmed) {
      setError('Please enter an order or tracking number')
      return
    }
    const trimmedVerification = verification.trim()
    if (!trimmedVerification) {
      setError('Please enter the order email or shipping ZIP/postal code')
      return
    }

    navigate(`/track/${encodeURIComponent(trimmed)}`, {
      state: { verification: trimmedVerification },
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-md"
    >
      <div className="text-center mb-8">
        <Package size={64} className="mx-auto mb-4 text-gray-500" />
        <h1 className="text-3xl font-black mb-2">Track Your Order</h1>
        <p className="text-gray-400">Enter your order or tracking number to see the latest status</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <input
            type="text"
            value={lookup}
            onChange={(event) => {
              setLookup(event.target.value)
              setError('')
            }}
            placeholder="e.g. ORD-ABC123 or 1Z999..."
            className="w-full bg-zinc-900 border border-zinc-700 rounded px-4 py-4 text-center text-lg font-mono uppercase tracking-wider focus:border-white focus:outline-none"
          />
        </div>
        <div>
          <input
            type="text"
            value={verification}
            onChange={(event) => {
              setVerification(event.target.value)
              setError('')
            }}
            placeholder="Email or shipping ZIP/postal code"
            className="w-full bg-zinc-900 border border-zinc-700 rounded px-4 py-4 text-center text-sm focus:border-white focus:outline-none"
          />
          {error && <p className="text-red-400 text-sm mt-2 text-center">{error}</p>}
        </div>

        <button
          type="submit"
          className="w-full py-4 bg-white text-black font-bold hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
        >
          <Search size={20} />
          Track Order
        </button>
      </form>

      {onBack && (
        <div className="mt-8 text-center">
          <button onClick={onBack} className="text-gray-400 hover:text-white text-sm">
            {backLabel}
          </button>
        </div>
      )}

      <div className="mt-8 bg-zinc-900 border border-zinc-800 p-4 rounded text-sm text-gray-400">
        <p className="font-bold text-white mb-2">Where to find your number</p>
        <ul className="space-y-1">
          <li>- Check your order confirmation email</li>
          <li>- Look in your account order history</li>
          <li>- You can use either the store order number or the carrier tracking number</li>
        </ul>
      </div>
    </motion.div>
  )
}
