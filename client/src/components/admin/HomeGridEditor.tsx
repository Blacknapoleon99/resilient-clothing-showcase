import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../../config'
import MediaSelector from './MediaSelector'
import { formatUsd } from '../../utils/price'

interface Props {
  token: string
}

type Tile = { id: string; type: 'landscape' | 'vertical' | 'video' | 'image' | 'product'; mediaUrl?: string; backMediaUrl?: string; hoverVideoUrl?: string; productId?: string; variants?: string[]; swapIntervalSec?: number; href?: string; text?: string; title?: string; subtitle?: string; price?: string; description?: string; mediaScale?: number }

type HomeGrid = {
  version: number
  hoverEffect?: 'none' | 'product_media' | 'video_first' | 'scale' | 'swap'
  textColor?: string
  backdropImageUrl?: string
  backdropMediaUrl?: string
  backdropMediaType?: 'image' | 'video'
  backdropMediaFit?: 'cover' | 'contain'
  backdropMediaOpacity?: number
  backdropOverlayOpacity?: number
  garmentOpacity?: number
  fixed: Tile[]
  pool: Tile[]
}

const API_URL = API_BASE
const VIDEO_FILE_PATTERN = /\.(mp4|webm|ogg|mov|m4v)(\?|#|$)/i

const inferBackdropType = (url?: string, explicitType?: 'image' | 'video', legacyImageUrl?: string): 'image' | 'video' => {
  if (explicitType === 'image' || explicitType === 'video') return explicitType
  if (legacyImageUrl && !url) return 'image'
  if (!url) return 'image'
  return VIDEO_FILE_PATTERN.test(url) ? 'video' : 'image'
}

const inferBackdropFit = (type: 'image' | 'video', explicitFit?: 'cover' | 'contain'): 'cover' | 'contain' => {
  if (type === 'video') return 'cover'
  if (explicitFit === 'cover' || explicitFit === 'contain') return explicitFit
  return 'cover'
}

const normalizeBackdrop = (current: HomeGrid): HomeGrid => {
  const backdropMediaUrl = current.backdropMediaUrl || current.backdropImageUrl || ''
  const backdropMediaType = inferBackdropType(backdropMediaUrl, current.backdropMediaType, current.backdropImageUrl)
  const backdropMediaFit = inferBackdropFit(backdropMediaType, current.backdropMediaFit)

  return {
    ...current,
    backdropMediaUrl,
    backdropMediaType,
    backdropMediaFit,
    backdropImageUrl: backdropMediaType === 'image' ? backdropMediaUrl : '',
  }
}

const getScaleStatus = (scale: number | undefined) => {
  const value = Number.isFinite(scale) ? (scale as number) : 1

  if (value <= 0.9) {
    return {
      label: 'Reduced',
      hint: 'Smaller than default',
      className: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
    }
  }

  if (value >= 1.1) {
    return {
      label: 'Oversized',
      hint: 'Larger than default',
      className: 'border-sky-500/40 bg-sky-500/10 text-sky-200',
    }
  }

  return {
    label: 'Recommended',
    hint: 'Balanced auto-fit',
    className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
  }
}

export default function HomeGridEditor({ token }: Props) {
  const [data, setData] = useState<HomeGrid>({ version: 1, fixed: [], pool: [] })
  const [loading, setLoading] = useState(false)
  const [selecting, setSelecting] = useState<{ list: 'fixed' | 'pool'; index: number; type: 'image' | 'video' | null } | null>(null)
  const [selectingBack, setSelectingBack] = useState<{ list: 'fixed' | 'pool'; index: number } | null>(null)
  const [selectingHoverVid, setSelectingHoverVid] = useState<{ list: 'fixed' | 'pool'; index: number } | null>(null)
  const [selectingVariants, setSelectingVariants] = useState<{ list: 'fixed' | 'pool'; index: number; slot?: number } | null>(null)
  const [selectingBackdrop, setSelectingBackdrop] = useState<'image' | 'video' | null>(null)
  const [selectingProductLink, setSelectingProductLink] = useState<{ list: 'fixed' | 'pool'; index: number } | null>(null)
  const [selectingProduct, setSelectingProduct] = useState<{ list: 'fixed' | 'pool'; index: number } | null>(null)
  const [products, setProducts] = useState<any[]>([])
  const [editorClock, setEditorClock] = useState(0)
  const currentBackdropType = data.backdropMediaType || inferBackdropType(data.backdropMediaUrl || data.backdropImageUrl || '', undefined, data.backdropImageUrl)

  useEffect(() => { fetchData() }, [])

  useEffect(() => {
    const id = setInterval(() => setEditorClock((t) => t + 200), 200)
    return () => clearInterval(id)
  }, [])

  const setBackdrop = (url: string, type: 'image' | 'video') => {
    setData((current) => {
      const currentType = current.backdropMediaType || inferBackdropType(current.backdropMediaUrl || current.backdropImageUrl || '', undefined, current.backdropImageUrl)
      const nextFit = currentType === type
        ? inferBackdropFit(type, current.backdropMediaFit)
        : inferBackdropFit(type)

      return {
        ...current,
        backdropMediaUrl: url,
        backdropMediaType: type,
        backdropMediaFit: nextFit,
        backdropImageUrl: type === 'image' ? url : '',
      }
    })
  }

  const fetchData = async () => {
    try {
      const res = await axios.get(`${API_URL}/content/home_grid`, { headers: { Authorization: `Bearer ${token}` } })
      if (res.data?.success && res.data?.data?.value) {
        const parsed = JSON.parse(res.data.data.value)
        setData(normalizeBackdrop({
          version: parsed.version || 1,
          hoverEffect: parsed.hoverEffect || 'product_media',
          textColor: parsed.textColor || '#ffffff',
          backdropImageUrl: parsed.backdropImageUrl || '',
          backdropMediaUrl: parsed.backdropMediaUrl || parsed.backdropImageUrl || '',
          backdropMediaType: inferBackdropType(parsed.backdropMediaUrl || parsed.backdropImageUrl || '', parsed.backdropMediaType, parsed.backdropImageUrl),
          backdropMediaFit: inferBackdropFit(
            inferBackdropType(parsed.backdropMediaUrl || parsed.backdropImageUrl || '', parsed.backdropMediaType, parsed.backdropImageUrl),
            parsed.backdropMediaFit
          ),
          backdropMediaOpacity: typeof parsed.backdropMediaOpacity === 'number' ? parsed.backdropMediaOpacity : 1,
          backdropOverlayOpacity: typeof parsed.backdropOverlayOpacity === 'number' ? parsed.backdropOverlayOpacity : 0,
          garmentOpacity: typeof parsed.garmentOpacity === 'number' ? parsed.garmentOpacity : 0.72,
          fixed: parsed.fixed || [],
          pool: parsed.pool || [],
        }))
      }
    } catch { }
  }

  const addTile = (list: 'fixed' | 'pool', type: Tile['type']) => {
    const tile: Tile = { id: `${list}-${Date.now()}`, type, mediaUrl: '' }
    setData((d) => ({ ...d, [list]: [...(d[list] as Tile[]), tile] }))
  }

  const updateTile = (list: 'fixed' | 'pool', index: number, patch: Partial<Tile>) => {
    setData((d) => {
      const arr = [...(d[list] as Tile[])]
      arr[index] = { ...arr[index], ...patch }
      return { ...d, [list]: arr }
    })
  }

  const removeTile = (list: 'fixed' | 'pool', index: number) => {
    setData((d) => {
      const arr = [...(d[list] as Tile[])]
      arr.splice(index, 1)
      return { ...d, [list]: arr }
    })
  }

  const save = async () => {
    setLoading(true)
    try {
      const payload = { value: JSON.stringify(normalizeBackdrop(data)), type: 'json' }
      const res = await axios.put(`${API_URL}/content/home_grid`, payload, { headers: { Authorization: `Bearer ${token}` } })
      if (res.data?.success) {
        await fetchData()
      }
    } catch { } finally { setLoading(false) }
  }

  const renderScaleControl = (list: 'fixed' | 'pool', index: number, tile: Tile) => (
    <div className="mb-3 border border-zinc-800 p-3">
      <div className="flex items-center justify-between gap-3">
        <label className="text-sm font-medium">Tile Scale</label>
        <div className="text-xs text-gray-400">{Math.round((tile.mediaScale ?? 1) * 100)}%</div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span
          className={`inline-flex items-center rounded-full border px-2 py-1 text-[11px] font-medium tracking-wide ${getScaleStatus(tile.mediaScale).className}`}
        >
          {getScaleStatus(tile.mediaScale).label}
        </span>
        <span className="text-[11px] text-gray-500">{getScaleStatus(tile.mediaScale).hint}</span>
      </div>
      <input
        type="range"
        min="0.6"
        max="1.6"
        step="0.05"
        value={tile.mediaScale ?? 1}
        onChange={(e) => updateTile(list, index, { mediaScale: parseFloat(e.target.value) })}
        className="mt-3 w-full accent-white"
      />
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-gray-500">
        <span>Smaller</span>
        <button
          type="button"
          onClick={() => updateTile(list, index, { mediaScale: 1 })}
          className="px-2 py-1 border border-zinc-800 hover:bg-zinc-800 text-gray-300"
        >
          Reset
        </button>
        <span>Larger</span>
      </div>
    </div>
  )

  return (
    <div className="bg-zinc-900 p-6 border border-zinc-800">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h3 className="text-2xl font-bold">Homepage Layout</h3>
          <p className="text-sm text-gray-400 mt-2">Manage the shared backdrop media behind the homepage tiles.</p>
        </div>
        <div className="flex items-start gap-3">
          <label className="text-sm text-gray-300">Hover Effect</label>
          <div>
            <select value={data.hoverEffect || 'product_media'} onChange={(e) => setData({ ...data, hoverEffect: e.target.value as HomeGrid['hoverEffect'] })} className="bg-black border border-zinc-800 px-3 py-2">
              <option value="product_media">Front to Back Flip</option>
              <option value="video_first">Video First</option>
              <option value="swap">Swap Variants</option>
              <option value="scale">Scale on Hover</option>
              <option value="none">None</option>
            </select>
            <p className="mt-2 text-xs text-gray-500">Pool tiles with variant arrays use the first two variant slots for flip mode.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-300">Overlay Text Color</label>
          <input type="color" value={data.textColor || '#ffffff'} onChange={(e) => setData({ ...data, textColor: e.target.value })} className="w-10 h-10 bg-black border border-zinc-800" />
        </div>
        <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={save} disabled={loading} className="bg-white text-black px-4 py-2 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50">{loading ? 'Saving...' : 'Save'}</motion.button>
      </div>

      <div className="mb-8 border border-zinc-800 p-4">
        <h4 className="text-lg font-medium mb-4">Shared Backdrop</h4>
        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="flex gap-2 mb-3">
              <button onClick={() => setSelectingBackdrop('image')} className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800">Select Backdrop Image</button>
              <button onClick={() => setSelectingBackdrop('video')} className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800">Select Backdrop Video</button>
              <button onClick={() => setBackdrop('', 'image')} className="px-3 py-2 border border-red-500 text-red-500 hover:bg-red-500/10">Clear Backdrop</button>
            </div>
            <div className="grid md:grid-cols-[160px_1fr] gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Backdrop Type</label>
                <select
                  value={data.backdropMediaType || inferBackdropType(data.backdropMediaUrl || data.backdropImageUrl || '', undefined, data.backdropImageUrl)}
                  onChange={(e) => setBackdrop(data.backdropMediaUrl || data.backdropImageUrl || '', e.target.value as 'image' | 'video')}
                  className="w-full bg-black border border-zinc-800 px-3 py-2"
                >
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Backdrop URL</label>
                <input
                  value={data.backdropMediaUrl || data.backdropImageUrl || ''}
                  onChange={(e) => setBackdrop(e.target.value, data.backdropMediaType || inferBackdropType(e.target.value, undefined, data.backdropImageUrl))}
                  placeholder="Backdrop image or video URL"
                  className="w-full bg-black border border-zinc-800 px-3 py-2"
                />
              </div>
            </div>
            <div className="grid md:grid-cols-3 gap-4 mt-4">
              <div>
                <label className="block text-sm font-medium mb-1">Backdrop Fit</label>
                <select
                  value={data.backdropMediaFit || inferBackdropFit(currentBackdropType)}
                  onChange={(e) => setData({ ...data, backdropMediaFit: e.target.value as 'cover' | 'contain' })}
                  className="w-full bg-black border border-zinc-800 px-3 py-2"
                >
                  <option value="cover">Cover (fill layout)</option>
                  {currentBackdropType === 'image' && <option value="contain">Contain (show full media)</option>}
                </select>
                {currentBackdropType === 'video' && (
                  <p className="mt-2 text-xs text-gray-500">Video backdrops always fill the layout so black bars do not show.</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Backdrop Media Opacity</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={data.backdropMediaOpacity ?? 1}
                  onChange={(e) => setData({ ...data, backdropMediaOpacity: parseFloat(e.target.value) })}
                  className="w-full accent-white"
                />
                <div className="mt-2 text-xs text-gray-500">{Math.round((data.backdropMediaOpacity ?? 1) * 100)}%</div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Backdrop Overlay Opacity</label>
                <input type="number" step="0.05" min="0" max="1" value={data.backdropOverlayOpacity ?? 0} onChange={(e) => setData({ ...data, backdropOverlayOpacity: parseFloat(e.target.value) })} className="w-full bg-black border border-zinc-800 px-3 py-2" />
              </div>
            </div>
          </div>
          <div className="border border-zinc-800 bg-black p-3">
            <div className="text-sm text-gray-400 mb-3">Backdrop Preview</div>
            <div className="relative aspect-[4/5] overflow-hidden border border-zinc-800 bg-zinc-950">
              {(data.backdropMediaUrl || data.backdropImageUrl) ? (
                <>
                  {(data.backdropMediaType || inferBackdropType(data.backdropMediaUrl || data.backdropImageUrl || '', undefined, data.backdropImageUrl)) === 'video' ? (
                    <video
                      src={data.backdropMediaUrl || data.backdropImageUrl || ''}
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      className={`absolute inset-0 w-full h-full ${(data.backdropMediaFit || inferBackdropFit(data.backdropMediaType || inferBackdropType(data.backdropMediaUrl || data.backdropImageUrl || '', undefined, data.backdropImageUrl))) === 'contain' ? 'object-contain' : 'object-cover'}`}
                      style={{ opacity: data.backdropMediaOpacity ?? 1 }}
                    />
                  ) : (
                    <img src={data.backdropMediaUrl || data.backdropImageUrl || ''} alt="Backdrop preview" className={`absolute inset-0 w-full h-full ${(data.backdropMediaFit || inferBackdropFit(data.backdropMediaType || inferBackdropType(data.backdropMediaUrl || data.backdropImageUrl || '', undefined, data.backdropImageUrl))) === 'contain' ? 'object-contain' : 'object-cover'}`} style={{ opacity: data.backdropMediaOpacity ?? 1 }} />
                  )}
                  {(data.backdropOverlayOpacity ?? 0) > 0 && (
                    <div className="absolute inset-0 bg-zinc-500" style={{ opacity: data.backdropOverlayOpacity ?? 0 }} />
                  )}
                </>
              ) : (
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.18),transparent_40%),linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.12))]" />
              )}
              <div className="absolute inset-[12%] border border-white/20">
                <div className="absolute inset-[18%] border border-white/35 bg-white/10 backdrop-blur-[1px]" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <h4 className="text-lg font-medium mb-3">Fixed Row</h4>
        <div className="grid md:grid-cols-2 gap-4">
          {data.fixed.map((t, i) => (
            <div key={t.id} className="border border-zinc-800 p-4">
              <div className="flex gap-2 mb-3">
                <select value={t.type} onChange={(e) => updateTile('fixed', i, { type: e.target.value as Tile['type'] })} className="bg-black border border-zinc-800 px-2 py-1">
                  <option value="vertical">vertical</option>
                  <option value="landscape">landscape</option>
                  <option value="image">image</option>
                  <option value="video">video</option>
                  <option value="product">product</option>
                </select>
                {t.type === 'product' ? (
                  <button onClick={() => setSelectingProduct({ list: 'fixed', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Product</button>
                ) : (
                  <button onClick={() => setSelecting({ list: 'fixed', index: i, type: t.type === 'video' ? 'video' : 'image' })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Media</button>
                )}
                <button onClick={() => setSelectingProductLink({ list: 'fixed', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Attach Product Link</button>
                <button onClick={() => removeTile('fixed', i)} className="px-3 py-1 border border-red-500 text-red-500 hover:bg-red-500/10">Remove</button>
              </div>
              {t.type === 'product' ? (
                <input value={t.productId || ''} onChange={(e) => updateTile('fixed', i, { productId: e.target.value })} placeholder="Product ID" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
              ) : (
                <>
                  <div className="flex gap-2 mb-2">
                    <button onClick={() => setSelecting({ list: 'fixed', index: i, type: t.type === 'video' ? 'video' : 'image' })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Media</button>
                    <button onClick={() => setSelectingBack({ list: 'fixed', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Back Image</button>
                    <button onClick={() => setSelectingHoverVid({ list: 'fixed', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Hover Video</button>
                    <button onClick={() => setSelectingVariants({ list: 'fixed', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Add Variant Images</button>
                  </div>
                  <input value={t.mediaUrl || ''} onChange={(e) => updateTile('fixed', i, { mediaUrl: e.target.value })} placeholder="Media URL" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
                  <input value={t.backMediaUrl || ''} onChange={(e) => updateTile('fixed', i, { backMediaUrl: e.target.value })} placeholder="Back Image URL (optional)" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
                  <input value={t.hoverVideoUrl || ''} onChange={(e) => updateTile('fixed', i, { hoverVideoUrl: e.target.value })} placeholder="Hover Video URL (optional)" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
                  <div className="mb-2">
                    <label className="block text-sm font-medium mb-1">Swap Speed (sec)</label>
                    <input type="number" step="0.1" min="0.1" value={t.swapIntervalSec ?? 0.6} onChange={(e) => updateTile('fixed', i, { swapIntervalSec: parseFloat(e.target.value.replace(',', '.')) })} className="w-full bg-black border border-zinc-800 px-3 py-2" />
                    {(t.variants?.length || 0) > 0 && <div className="text-xs text-gray-400 mt-1">Variants: {t.variants!.length}</div>}
                  </div>
                </>
              )}
              {renderScaleControl('fixed', i, t)}
              <div className="grid grid-cols-2 gap-2 mb-2">
                <input value={t.title || ''} onChange={(e) => updateTile('fixed', i, { title: e.target.value })} placeholder="Title" className="bg-black border border-zinc-800 px-3 py-2" />
                <input value={t.subtitle || ''} onChange={(e) => updateTile('fixed', i, { subtitle: e.target.value })} placeholder="Subtitle" className="bg-black border border-zinc-800 px-3 py-2" />
              </div>
              <input value={t.description || ''} onChange={(e) => updateTile('fixed', i, { description: e.target.value })} placeholder="Description" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
              <div className="grid grid-cols-2 gap-2 mb-2">
                <input
                  value={t.type === 'product' ? '' : (t.price || '')}
                  onChange={(e) => updateTile('fixed', i, { price: e.target.value })}
                  placeholder={t.type === 'product' ? 'Live product price is used automatically' : 'Price'}
                  disabled={t.type === 'product'}
                  className="bg-black border border-zinc-800 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-60"
                />
                <input value={t.href || ''} onChange={(e) => updateTile('fixed', i, { href: e.target.value })} placeholder="Link (optional)" className="bg-black border border-zinc-800 px-3 py-2" />
              </div>
              <input value={t.text || ''} onChange={(e) => updateTile('fixed', i, { text: e.target.value })} placeholder="Overlay text (optional)" className="w-full bg-black border border-zinc-800 px-3 py-2" />
            </div>
          ))}
        </div>
        <div className="flex gap-2 mt-3">
          <button onClick={() => addTile('fixed', 'vertical')} className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800">Add Vertical</button>
          <button onClick={() => addTile('fixed', 'landscape')} className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800">Add Landscape</button>
          <button onClick={() => addTile('fixed', 'video')} className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800">Add Video</button>
        </div>
      </div>

      <div>
        <h4 className="text-lg font-medium mb-3">Randomized Pool</h4>
        <div className="grid md:grid-cols-3 gap-4">
          {data.pool.map((t, i) => (
            <div key={t.id} className="border border-zinc-800 p-4">
              <div className="flex gap-2 mb-3">
                <select value={t.type} onChange={(e) => updateTile('pool', i, { type: e.target.value as Tile['type'] })} className="bg-black border border-zinc-800 px-2 py-1">
                  <option value="vertical">vertical</option>
                  <option value="landscape">landscape</option>
                  <option value="image">image</option>
                  <option value="video">video</option>
                  <option value="product">product</option>
                </select>
                {t.type === 'product' ? (
                  <button onClick={() => setSelectingProduct({ list: 'pool', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Product</button>
                ) : (
                  <button onClick={() => setSelecting({ list: 'pool', index: i, type: t.type === 'video' ? 'video' : 'image' })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Media</button>
                )}
                <button onClick={() => setSelectingProductLink({ list: 'pool', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Attach Product Link</button>
                <button onClick={() => removeTile('pool', i)} className="px-3 py-1 border border-red-500 text-red-500 hover:bg-red-500/10">Remove</button>
              </div>
              {t.type === 'product' ? (
                <input value={t.productId || ''} onChange={(e) => updateTile('pool', i, { productId: e.target.value })} placeholder="Product ID" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
              ) : (
                <>
                  <div className="flex gap-2 mb-2">
                    <button onClick={() => setSelecting({ list: 'pool', index: i, type: t.type === 'video' ? 'video' : 'image' })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Media</button>
                    <button onClick={() => setSelectingBack({ list: 'pool', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Back Image</button>
                    <button onClick={() => setSelectingHoverVid({ list: 'pool', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Hover Video</button>
                    <button onClick={() => setSelectingVariants({ list: 'pool', index: i })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Add Variant Images</button>
                  </div>
                  <input value={t.mediaUrl || ''} onChange={(e) => updateTile('pool', i, { mediaUrl: e.target.value })} placeholder="Media URL" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
                  <input value={t.backMediaUrl || ''} onChange={(e) => updateTile('pool', i, { backMediaUrl: e.target.value })} placeholder="Back Image URL (optional)" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
                  <input value={t.hoverVideoUrl || ''} onChange={(e) => updateTile('pool', i, { hoverVideoUrl: e.target.value })} placeholder="Hover Video URL (optional)" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
                  <div className="mb-2">
                    <label className="block text-sm font-medium mb-1">Swap Speed (sec)</label>
                    <input type="number" step="0.1" min="0.1" value={t.swapIntervalSec ?? 0.6} onChange={(e) => updateTile('pool', i, { swapIntervalSec: parseFloat(e.target.value.replace(',', '.')) })} className="w-full bg-black border border-zinc-800 px-3 py-2" />
                    {(t.variants?.length || 0) > 0 && <div className="text-xs text-gray-400 mt-1">Variants: {t.variants!.length}</div>}
                    {(t.variants?.length || 0) > 0 && (
                      <div className="mt-2">
                        <div className="text-sm mb-2">Variant Images</div>
                        <div className="grid grid-cols-4 gap-2">
                          {t.variants!.map((vUrl, vIdx) => (
                            <div key={`${t.id}-var-${vIdx}`} className="relative">
                              <img src={vUrl} alt="variant" loading="lazy" className="w-full h-16 object-cover bg-zinc-800 border border-zinc-800" />
                              <button
                                onClick={() => {
                                  const next = [...(t.variants || [])]
                                  next.splice(vIdx, 1)
                                  updateTile('pool', i, { variants: next })
                                }}
                                className="absolute top-1 right-1 text-xs px-2 py-1 bg-red-500 text-white"
                              >Remove</button>
                            </div>
                          ))}
                        </div>
                        {(() => {
                          const variants = t.variants || []
                          const fallbacks = [t.mediaUrl, t.backMediaUrl].filter(Boolean) as string[]
                          const list = variants.length ? variants : fallbacks
                          if (list.length === 0) return null
                      const rawSwap = (t as any).swapIntervalSec ?? 0.6
                          const swapSec = typeof rawSwap === 'string' ? parseFloat(String(rawSwap).replace(',', '.')) : rawSwap
                          const ms = Math.max(100, Math.round(((Number.isFinite(swapSec) ? swapSec : 0.6) * 1000)))
                          const activeIdx = Math.floor(editorClock / ms) % list.length

                          return (
                            <div className="mt-3">
                              <div className="text-sm mb-2">Active Preview</div>
                              <div className="flex items-center gap-2 relative w-16 h-16 bg-zinc-800 border border-zinc-800">
                                {list.map((url, idx) => (
                                  <img
                                    key={idx}
                                    src={url}
                                    alt="active"
                                    loading="lazy"
                                    className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
                                    style={{ opacity: idx === activeIdx ? 1 : 0 }}
                                  />
                                ))}
                              </div>
                              <div className="text-xs text-gray-400 mt-1">Slot {activeIdx + 1}</div>
                            </div>
                          )
                        })()}
                        <div className="mt-2">
                          <button
                            onClick={() => updateTile('pool', i, { variants: [] })}
                            className="px-3 py-1 border border-red-500 text-red-500 hover:bg-red-500/10"
                          >Clear All Variants</button>
                        </div>
                      </div>
                    )}
                    <div className="mt-3">
                      <div className="text-sm mb-2">Variant Slots (1-5)</div>
                      <div className="grid grid-cols-5 gap-2">
                        {[0, 1, 2, 3, 4].map((slot) => {
                          const url = (t.variants || [])[slot]
                          return (
                            <div key={`${t.id}-slot-${slot}`} className="border border-zinc-800 p-2">
                              {url ? (
                                <img src={url} alt="slot" loading="lazy" className="w-full h-16 object-cover bg-zinc-800 mb-2" />
                              ) : (
                                <div className="w-full h-16 bg-zinc-800 mb-2" />
                              )}
                              <div className="flex flex-col gap-1">
                                <button onClick={() => setSelectingVariants({ list: 'pool', index: i, slot })} className="px-2 py-1 border border-zinc-800 hover:bg-zinc-800 text-xs">Set Slot {slot + 1}</button>
                                {url && (
                                  <button onClick={() => {
                                    const arr = [...(t.variants || [])]
                                    arr[slot] = undefined as any
                                    const cleaned = arr.filter((x) => !!x).slice(0, 5)
                                    updateTile('pool', i, { variants: cleaned })
                                  }} className="px-2 py-1 border border-red-500 text-red-500 hover:bg-red-500/10 text-xs">Clear</button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </>
              )}
              {renderScaleControl('pool', i, t)}
              <div className="grid grid-cols-2 gap-2 mb-2">
                <input value={t.title || ''} onChange={(e) => updateTile('pool', i, { title: e.target.value })} placeholder="Title" className="bg-black border border-zinc-800 px-3 py-2" />
                <input value={t.subtitle || ''} onChange={(e) => updateTile('pool', i, { subtitle: e.target.value })} placeholder="Subtitle" className="bg-black border border-zinc-800 px-3 py-2" />
              </div>
              <input value={t.description || ''} onChange={(e) => updateTile('pool', i, { description: e.target.value })} placeholder="Description" className="w-full bg-black border border-zinc-800 px-3 py-2 mb-2" />
              <div className="grid grid-cols-2 gap-2 mb-2">
                <input
                  value={t.type === 'product' ? '' : (t.price || '')}
                  onChange={(e) => updateTile('pool', i, { price: e.target.value })}
                  placeholder={t.type === 'product' ? 'Live product price is used automatically' : 'Price'}
                  disabled={t.type === 'product'}
                  className="bg-black border border-zinc-800 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-60"
                />
                <input value={t.href || ''} onChange={(e) => updateTile('pool', i, { href: e.target.value })} placeholder="Link (optional)" className="bg-black border border-zinc-800 px-3 py-2" />
              </div>
              <input value={t.text || ''} onChange={(e) => updateTile('pool', i, { text: e.target.value })} placeholder="Overlay text (optional)" className="w-full bg-black border border-zinc-800 px-3 py-2" />
            </div>
          ))}
        </div>
        <div className="flex gap-2 mt-3">
          <button onClick={() => addTile('pool', 'vertical')} className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800">Add Vertical</button>
          <button onClick={() => addTile('pool', 'landscape')} className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800">Add Landscape</button>
          <button onClick={() => addTile('pool', 'video')} className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800">Add Video</button>
        </div>
      </div>

      <MediaSelector
        token={token}
        isOpen={!!selecting}
        onClose={() => setSelecting(null)}
        onSelect={(m) => {
          if (!selecting) return
          const url = m.url
          updateTile(selecting.list, selecting.index, { mediaUrl: url })
          setSelecting(null)
        }}
        type={selecting?.type || 'all'}
        title="Select Media"
      />

      <MediaSelector
        token={token}
        isOpen={!!selectingBackdrop}
        onClose={() => setSelectingBackdrop(null)}
        onSelect={(media) => {
          if (!selectingBackdrop) return
          setBackdrop(media.url, selectingBackdrop)
          setSelectingBackdrop(null)
        }}
        type={selectingBackdrop || 'image'}
        title={selectingBackdrop === 'video' ? 'Select Backdrop Video' : 'Select Backdrop Image'}
      />

      <MediaSelector
        token={token}
        isOpen={!!selectingVariants}
        onClose={() => setSelectingVariants(null)}
        onSelect={(m) => {
          if (!selectingVariants) return
          const list = selectingVariants.list
          const idx = selectingVariants.index
          const current = (list === 'fixed' ? data.fixed[idx] : data.pool[idx]).variants || []
          if (typeof selectingVariants.slot === 'number') {
            const arr = [...current]
            arr[selectingVariants.slot] = m.url
            const cleaned = arr.filter((x) => !!x).slice(0, 5)
            updateTile(list, idx, { variants: cleaned })
          } else {
            updateTile(list, idx, { variants: [...current, m.url].slice(0, 5) })
          }
        }}
        type={'image'}
        title="Add Variant Images"
        multiSelect
      />

      <MediaSelector
        token={token}
        isOpen={!!selectingBack}
        onClose={() => setSelectingBack(null)}
        onSelect={(m) => {
          if (!selectingBack) return
          updateTile(selectingBack.list, selectingBack.index, { backMediaUrl: m.url })
          setSelectingBack(null)
        }}
        type={'image'}
        title="Select Back Image"
      />

      <MediaSelector
        token={token}
        isOpen={!!selectingHoverVid}
        onClose={() => setSelectingHoverVid(null)}
        onSelect={(m) => {
          if (!selectingHoverVid) return
          updateTile(selectingHoverVid.list, selectingHoverVid.index, { hoverVideoUrl: m.url })
          setSelectingHoverVid(null)
        }}
        type={'video'}
        title="Select Hover Video"
      />

      {/* Product Selector (inline) */}
      {selectingProduct && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6" onClick={() => setSelectingProduct(null)}>
          <div className="bg-zinc-900 w-full max-w-3xl p-6 border border-zinc-800" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-xl font-bold">Select Product</h4>
              <button onClick={() => setSelectingProduct(null)} className="text-gray-400 hover:text-white">x</button>
            </div>
            <div className="mb-4">
              <button
                className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800"
                onClick={async () => {
                  try {
                    const res = await axios.get(`${API_URL}/products`)
                    if (res.data?.success) setProducts(res.data.data)
                  } catch { }
                }}
              >
                Load Products
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 max-h-[60vh] overflow-y-auto">
              {products.map((p) => (
                <button key={p.id} onClick={() => {
                  updateTile(selectingProduct.list, selectingProduct.index, { type: 'product', productId: p.id, title: p.name, price: '', href: `/product/${p.id}` })
                  setSelectingProduct(null)
                }} className="border border-zinc-800 hover:bg-zinc-800 p-3 text-left">
                  {p.frontImage ? (
                    <img src={p.frontImage} alt={p.name} loading="lazy" className="w-full h-24 object-cover bg-zinc-800 mb-2" />
                  ) : (
                    <div className="w-full h-24 bg-zinc-800 mb-2" />
                  )}
                  <div className="text-sm font-medium">{p.name}</div>
                  <div className="text-xs text-gray-400">{formatUsd(p.price)}</div>
                </button>
              ))}
              {products.length === 0 && (
                <div className="col-span-3 text-sm text-gray-400">Click "Load Products" to fetch items</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Product Link Attacher */}
      {selectingProductLink && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6" onClick={() => setSelectingProductLink(null)}>
          <div className="bg-zinc-900 w-full max-w-3xl p-6 border border-zinc-800" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-xl font-bold">Attach Product Link</h4>
              <button onClick={() => setSelectingProductLink(null)} className="text-gray-400 hover:text-white">x</button>
            </div>
            <div className="mb-4">
              <button
                className="px-3 py-2 border border-zinc-800 hover:bg-zinc-800"
                onClick={async () => {
                  try {
                    const res = await axios.get(`${API_URL}/products`)
                    if (res.data?.success) setProducts(res.data.data)
                  } catch { }
                }}
              >
                Load Products
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 max-h-[60vh] overflow-y-auto">
              {products.map((p) => (
                <button key={p.id} onClick={() => {
                  const href = `/product/${p.id}`
                  updateTile(selectingProductLink.list, selectingProductLink.index, { href })
                  setSelectingProductLink(null)
                }} className="border border-zinc-800 hover:bg-zinc-800 p-3 text-left">
                  {p.frontImage ? (
                    <img src={p.frontImage} alt={p.name} loading="lazy" className="w-full h-24 object-cover bg-zinc-800 mb-2" />
                  ) : (
                    <div className="w-full h-24 bg-zinc-800 mb-2" />
                  )}
                  <div className="text-sm font-medium">{p.name}</div>
                  <div className="text-xs text-gray-400">{formatUsd(p.price)}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
