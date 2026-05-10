import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import axios from 'axios'
import { API_BASE } from '../config'

interface ContactModalProps {
  isOpen: boolean
  onClose: () => void
  toEmail?: string
}

const API_URL = API_BASE

export default function ContactModal({ isOpen, onClose, toEmail }: ContactModalProps) {
  const [subject, setSubject] = useState('General Inquiry')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      const res = await axios.post(`${API_URL}/contact`, { email, subject, message, toEmail })
      if (res.data?.success) {
        setSuccess('Message sent! We will get back to you soon.')
        setEmail(''); setMessage(''); setSubject('General Inquiry')
      } else {
        setError(res.data?.error || 'Failed to send message')
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to send message')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/80 z-50" onClick={onClose} />
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="fixed inset-0 z-50 flex items-center justify-center p-6" onClick={onClose}>
            <div className="bg-zinc-900 text-white w-full max-w-lg p-8 relative" onClick={(e) => e.stopPropagation()}>
              <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white"><X size={24} /></button>
              <h2 className="text-3xl font-black mb-6">Contact Us</h2>
              {error && <div className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 mb-4 text-sm">{error}</div>}
              {success && <div className="bg-green-500/10 border border-green-500 text-green-500 px-4 py-3 mb-4 text-sm">{success}</div>}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Reason</label>
                  <select value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full bg-zinc-800 text-white border border-zinc-700 px-4 py-3">
                    <option>General Inquiry</option>
                    <option>Order Issue</option>
                    <option>Returns & Exchanges</option>
                    <option>Partnership</option>
                    <option>Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Your Email</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full bg-zinc-800 text-white border border-zinc-700 px-4 py-3" placeholder="you@example.com" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Message</label>
                  <textarea value={message} onChange={(e) => setMessage(e.target.value)} required className="w-full bg-zinc-800 text-white border border-zinc-700 px-4 py-3 h-32" placeholder="Tell us more..." />
                </div>
                <motion.button type="submit" disabled={loading} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="w-full bg-white text-black py-3 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50">{loading ? 'Sending...' : 'Send'}</motion.button>
                <p className="text-xs text-gray-500 mt-2">We will email you back at the address provided.</p>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
