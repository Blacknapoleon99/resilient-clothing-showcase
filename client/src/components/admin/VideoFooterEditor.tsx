import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../../config'
import MediaSelector from './MediaSelector'

interface Props {
  token: string
}

type VideoFooter = { enabled: boolean; url: string; caption?: string; logoUrl?: string }

const API_URL = API_BASE

export default function VideoFooterEditor({ token }: Props) {
  const [data, setData] = useState<VideoFooter>({ enabled: false, url: '', caption: '', logoUrl: '' })
  const [loading, setLoading] = useState(false)
  const [selecting, setSelecting] = useState<'video' | 'logo' | null>(null)

  useEffect(() => { fetchData() }, [])

  const fetchData = async () => {
    try {
      const res = await axios.get(`${API_URL}/content/home_video_footer`, { headers: { Authorization: `Bearer ${token}` } })
      if (res.data?.success && res.data?.data?.value) {
        const parsed = JSON.parse(res.data.data.value)
        setData({ enabled: !!parsed.enabled, url: parsed.url || '', caption: parsed.caption || '', logoUrl: parsed.logoUrl || '' })
      }
    } catch { }
  }

  const save = async () => {
    setLoading(true)
    try {
      const payload = { value: JSON.stringify(data), type: 'json' }
      await axios.put(`${API_URL}/content/home_video_footer`, payload, { headers: { Authorization: `Bearer ${token}` } })
      await fetchData()
    } catch { } finally { setLoading(false) }
  }

  return (
    <div className="bg-zinc-900 p-6 border border-zinc-800">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-bold">Homepage Video Footer</h3>
        <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={save} disabled={loading} className="bg-white text-black px-4 py-2 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50">{loading ? 'Saving...' : 'Save'}</motion.button>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <label className="text-sm text-gray-300">Enabled</label>
        <input type="checkbox" checked={data.enabled} onChange={(e) => setData({ ...data, enabled: e.target.checked })} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Video URL</label>
          <input value={data.url} onChange={(e) => setData({ ...data, url: e.target.value })} placeholder="https://..." className="w-full bg-black border border-zinc-800 px-3 py-2" />
          <button onClick={() => setSelecting('video')} className="mt-2 px-3 py-2 border border-zinc-800 hover:bg-zinc-800">Select from Media</button>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Caption (optional)</label>
          <input value={data.caption || ''} onChange={(e) => setData({ ...data, caption: e.target.value })} placeholder="Write a short caption" className="w-full bg-black border border-zinc-800 px-3 py-2" />
        </div>
      </div>

      {/* Logo Overlay Section */}
      <div className="mt-6 pt-6 border-t border-zinc-800">
        <label className="block text-sm font-medium mb-2">Logo Overlay (centered at top of video)</label>
        {data.logoUrl && (
          <div className="mb-3 relative inline-block">
            <img src={data.logoUrl} alt="Logo" loading="lazy" className="w-64 h-64 object-contain bg-zinc-800" />
            <button
              onClick={() => setData({ ...data, logoUrl: '' })}
              className="absolute top-2 right-2 bg-red-500 text-white px-2 py-1 text-xs hover:bg-red-600"
            >
              Remove
            </button>
          </div>
        )}
        <button onClick={() => setSelecting('logo')} className="block px-3 py-2 border border-zinc-800 hover:bg-zinc-800">
          {data.logoUrl ? 'Change Logo' : 'Add Logo'}
        </button>
        <p className="text-xs text-gray-500 mt-2">This logo will appear centered at the top of the video footer section.</p>
      </div>

      {selecting && (
        <MediaSelector
          token={token}
          isOpen={true}
          onClose={() => setSelecting(null)}
          onSelect={(m) => {
            if (selecting === 'video') {
              setData({ ...data, url: m.url })
            } else {
              setData({ ...data, logoUrl: m.url })
            }
            setSelecting(null)
          }}
          type={selecting === 'video' ? 'video' : 'image'}
          title={selecting === 'video' ? 'Select Footer Video' : 'Select Footer Logo'}
        />
      )}
    </div>
  )
}
