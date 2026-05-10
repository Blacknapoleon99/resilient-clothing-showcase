import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { API_BASE } from '../config'
import MediaTile from './MediaTile'

type Tile = {
  id: string
  type: 'landscape' | 'vertical' | 'video' | 'image' | 'product'
  mediaUrl?: string
  backMediaUrl?: string
  hoverVideoUrl?: string
  productId?: string
  productIds?: string[]
  variants?: string[]
  swapIntervalSec?: number
  href?: string
  text?: string
  title?: string
  subtitle?: string
  price?: string
  description?: string
  mediaScale?: number
}

type HomeGridData = {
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
  hero?: {
    mediaUrl?: string
    type?: 'image' | 'video'
    headline?: string
    subheadline?: string
    ctaText?: string
    ctaHref?: string
    overlayOpacity?: number
    textPlacement?: 'center' | 'bottom' | 'top'
  }
  fixed: Tile[]
  pool: Tile[]
}

const API_URL = API_BASE
const VIDEO_FILE_PATTERN = /\.(mp4|webm|ogg|mov|m4v)(\?|#|$)/i

const resolveBackdropType = (mediaUrl?: string, explicitType?: 'image' | 'video', legacyImageUrl?: string): 'image' | 'video' | null => {
  if (explicitType === 'image' || explicitType === 'video') return explicitType
  if (legacyImageUrl && !mediaUrl) return 'image'
  if (!mediaUrl) return null
  return VIDEO_FILE_PATTERN.test(mediaUrl) ? 'video' : 'image'
}

const resolveBackdropFit = (
  mediaType: 'image' | 'video' | null,
  explicitFit?: 'cover' | 'contain'
): 'cover' | 'contain' => {
  if (mediaType === 'video') return 'cover'
  if (explicitFit === 'cover' || explicitFit === 'contain') return explicitFit
  return 'cover'
}

export default function HomeGrid() {
  const [data, setData] = useState<HomeGridData | null>(null)
  const [loading, setLoading] = useState(false)
  const [videoFooter, setVideoFooter] = useState<{ enabled: boolean; url: string; caption?: string; logoUrl?: string } | null>(null)
  const poolStartTsRef = useRef<number>(Date.now())

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const res = await axios.get(`${API_URL}/content/home_grid`)
        if (res.data?.success && res.data?.data?.value) {
          const parsed = JSON.parse(res.data.data.value)
          setData(parsed)
        }
        const vfRes = await axios.get(`${API_URL}/content/home_video_footer`)
        if (vfRes.data?.success && vfRes.data?.data?.value) {
          const parsed = JSON.parse(vfRes.data.data.value)
          setVideoFooter(parsed)
        }
      } catch { }
      setLoading(false)
    }
    fetchData()
  }, [])

  useEffect(() => {
    poolStartTsRef.current = Date.now()
  }, [data])

  // Global pool timer removed; tiles manage their own swap timers

  const shuffledPool = useMemo(() => {
    const arr = [...(data?.pool || [])]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
        ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }, [data])

  if (loading) {
    return <div className="w-full px-0 py-0 text-gray-400">Loading...</div>
  }

  if (!data) {
    return (
      <div className="w-full px-0 py-0">
        <div className="grid md:grid-cols-2 gap-0">
          <MediaTile textColor="#ffffff" hoverEffect="product_media" tile={{ id: 'd1', type: 'vertical', mediaUrl: 'https://images.unsplash.com/photo-1519741497674-611dbe98fbe0?w=1200', title: 'Winter Drop', subtitle: 'Outerwear', href: '#', price: '$180' }} />
          <MediaTile textColor="#ffffff" hoverEffect="product_media" tile={{ id: 'd2', type: 'vertical', mediaUrl: 'https://images.unsplash.com/photo-1520973834671-1970a3a3cd31?w=1200', title: 'Core Tee', subtitle: 'Essentials', href: '#', price: '$45' }} />
        </div>
        <div className="grid md:grid-cols-3 gap-0 mt-0">
          <MediaTile hoverEffect="product_media" tile={{ id: 'd3', type: 'landscape', mediaUrl: 'https://images.unsplash.com/photo-1518655048521-f130df041f66?w=1600', title: 'Layered Looks', subtitle: 'Editorial', href: '#' }} />
          <MediaTile hoverEffect="product_media" tile={{ id: 'd4', type: 'vertical', mediaUrl: 'https://images.unsplash.com/photo-1520973795256-7b0da31f1b16?w=1200', title: 'Cargo Pants', subtitle: 'Bottoms', href: '#', price: '$120' }} />
          <MediaTile hoverEffect="product_media" tile={{ id: 'd5', type: 'landscape', mediaUrl: 'https://images.unsplash.com/photo-1592878904946-10b35f31b3d6?w=1600', title: 'Accessories', subtitle: 'Caps & Bags', href: '#', price: '$35+' }} />
        </div>
      </div>
    )
  }

  const overlayOpacity = Number.isFinite(data.backdropOverlayOpacity)
    ? Math.min(1, Math.max(0, data.backdropOverlayOpacity || 0))
    : 0
  const backdropMediaOpacity = Number.isFinite(data.backdropMediaOpacity)
    ? Math.min(1, Math.max(0, data.backdropMediaOpacity || 0))
    : 1
  const backdropMediaUrl = data.backdropMediaUrl || data.backdropImageUrl || ''
  const configuredBackdropType = resolveBackdropType(backdropMediaUrl, data.backdropMediaType, data.backdropImageUrl)
  const backdropMediaType = configuredBackdropType
  const backdropMediaFit = resolveBackdropFit(backdropMediaType, data.backdropMediaFit)
  const backdropMediaClass = backdropMediaFit === 'contain' ? 'object-contain' : 'object-cover'
  const hasBackdropMedia = Boolean(backdropMediaUrl && backdropMediaType)
  const showVideoFooter = Boolean(
    videoFooter?.enabled
    && videoFooter.url
  )

  return (
    <div className="w-full px-0 py-0">
      <div className="relative isolate overflow-hidden bg-black px-4 py-4 md:px-6 md:py-6">
        {hasBackdropMedia && backdropMediaType === 'image' && (
          <>
            <img
              src={backdropMediaUrl}
              alt=""
              aria-hidden="true"
              className={`absolute inset-0 h-full w-full ${backdropMediaClass}`}
              style={{ opacity: backdropMediaOpacity }}
            />
            {overlayOpacity > 0 && (
              <div
                className="absolute inset-0 bg-zinc-500"
                style={{ opacity: overlayOpacity }}
              />
            )}
          </>
        )}
        {hasBackdropMedia && backdropMediaType === 'video' && (
          <>
            <video
              src={backdropMediaUrl}
              autoPlay
              muted
              loop
              playsInline
              preload="none"
              className={`absolute inset-0 h-full w-full ${backdropMediaClass}`}
              style={{ opacity: backdropMediaOpacity }}
            />
            {overlayOpacity > 0 && (
              <div
                className="absolute inset-0 bg-zinc-500"
                style={{ opacity: overlayOpacity }}
              />
            )}
          </>
        )}
        {!hasBackdropMedia && (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.45),transparent_35%),linear-gradient(180deg,rgba(148,163,184,0.18),rgba(203,213,225,0.28))]" />
        )}

        <div className="relative z-10 grid md:grid-cols-2 gap-4 md:gap-6">
          {data.fixed.slice(0, 2).map((tile) => (
            <MediaTile
              key={tile.id}
              list="fixed"
              textColor={data?.textColor}
              hoverEffect={data?.hoverEffect || 'product_media'}
              tile={tile}
            />
          ))}
        </div>

        <div className="relative z-10 mt-4 columns-1 gap-4 sm:columns-2 md:mt-6 md:columns-3 md:gap-6">
          {shuffledPool.map((tile) => (
            <div key={tile.id} className="mb-4 break-inside-avoid md:mb-6">
              <MediaTile
                list="pool"
                poolStartTs={poolStartTsRef.current}
                textColor={data?.textColor}
                hoverEffect={data?.hoverEffect || 'product_media'}
                tile={tile}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Optional Video Footer between layout and site footer */}
      {showVideoFooter && videoFooter && (
        <div className="w-full mt-0 -mt-px relative">
          <video src={videoFooter.url} autoPlay muted loop playsInline preload="none" className="w-full h-[40vh] md:h-[55vh] object-cover bg-black" />
          {/* Logo Overlay centered at top */}
          {videoFooter.logoUrl && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10">
              <img src={videoFooter.logoUrl} alt="" loading="lazy" className="w-32 h-32 md:w-48 md:h-48 object-contain drop-shadow-lg" />
            </div>
          )}
          {videoFooter.caption && (
            <p className="text-center text-sm text-gray-400 mt-2">{videoFooter.caption}</p>
          )}
        </div>
      )}
    </div>
  )
}
