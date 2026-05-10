import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../../config'

interface Props {
  token: string
}

type FooterLinks = {
  instagramUrl?: string
  instagramLabel?: string
  ownerUrl?: string
  emailAddress?: string
  contactUrl?: string
  designServicesUrl?: string
  designServicesLabel?: string
}

const API_URL = API_BASE

export default function FooterLinksEditor({ token }: Props) {
  const [data, setData] = useState<FooterLinks>({
    instagramUrl: 'https://www.instagram.com/stayrslnt_/',
    instagramLabel: 'stayrslnt_',
    ownerUrl: '',
    emailAddress: '',
    contactUrl: '',
    designServicesUrl: '/creative-services',
    designServicesLabel: 'Web & Graphic Design',
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => { fetchData() }, [])

  const fetchData = async () => {
    try {
      const res = await axios.get(`${API_URL}/content/footer_links`, { headers: { Authorization: `Bearer ${token}` } })
      if (res.data?.success && res.data?.data?.value) {
        const parsed = JSON.parse(res.data.data.value)
        setData({
          instagramUrl: parsed.instagramUrl || 'https://www.instagram.com/stayrslnt_/',
          instagramLabel: parsed.instagramLabel || 'stayrslnt_',
          ownerUrl: parsed.ownerUrl || '',
          emailAddress: parsed.emailAddress || '',
          contactUrl: parsed.contactUrl || '',
          designServicesUrl: parsed.designServicesUrl || '/creative-services',
          designServicesLabel: parsed.designServicesLabel || 'Web & Graphic Design',
        })
      }
    } catch {}
  }

  const save = async () => {
    setLoading(true)
    try {
      const payload = { value: JSON.stringify(data), type: 'json' }
      await axios.put(`${API_URL}/content/footer_links`, payload, { headers: { Authorization: `Bearer ${token}` } })
      await fetchData()
    } catch {} finally { setLoading(false) }
  }

  return (
    <div className="bg-zinc-900 p-6 border border-zinc-800">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-bold">Footer Links</h3>
        <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={save} disabled={loading} className="bg-white text-black px-4 py-2 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50">{loading ? 'Saving...' : 'Save'}</motion.button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Instagram URL</label>
          <input value={data.instagramUrl || ''} onChange={(e) => setData({ ...data, instagramUrl: e.target.value })} placeholder="https://instagram.com/..." className="w-full bg-black border border-zinc-800 px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Instagram Label</label>
          <input value={data.instagramLabel || ''} onChange={(e) => setData({ ...data, instagramLabel: e.target.value })} placeholder="stayrslnt_" className="w-full bg-black border border-zinc-800 px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Owner URL</label>
          <input value={data.ownerUrl || ''} onChange={(e) => setData({ ...data, ownerUrl: e.target.value })} placeholder="https://..." className="w-full bg-black border border-zinc-800 px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Contact URL</label>
          <input value={data.contactUrl || ''} onChange={(e) => setData({ ...data, contactUrl: e.target.value })} placeholder="https://... or mailto:..." className="w-full bg-black border border-zinc-800 px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Email Address</label>
          <input value={data.emailAddress || ''} onChange={(e) => setData({ ...data, emailAddress: e.target.value })} placeholder="orders@resilientclothing.com" className="w-full bg-black border border-zinc-800 px-3 py-2" />
          <p className="text-xs text-gray-500 mt-1">Used when Contact URL is empty (mailto:email)</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Design Services URL</label>
          <input value={data.designServicesUrl || ''} onChange={(e) => setData({ ...data, designServicesUrl: e.target.value })} placeholder="/creative-services" className="w-full bg-black border border-zinc-800 px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Design Services Label</label>
          <input value={data.designServicesLabel || ''} onChange={(e) => setData({ ...data, designServicesLabel: e.target.value })} placeholder="Web & Graphic Design" className="w-full bg-black border border-zinc-800 px-3 py-2" />
        </div>
      </div>
    </div>
  )
}
