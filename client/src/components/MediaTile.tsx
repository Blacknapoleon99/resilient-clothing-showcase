import { PointerEvent, ReactNode, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { API_BASE } from '../config'
import { formatUsd } from '../utils/price'

interface MediaTileProps {
  hoverEffect?: 'none' | 'product_media' | 'video_first' | 'scale' | 'swap'
  textColor?: string
  list?: 'fixed' | 'pool'
  poolStartTs?: number
  tile: {
    id: string
    type: 'landscape' | 'vertical' | 'video' | 'image' | 'product'
    mediaUrl?: string
    backMediaUrl?: string
    hoverVideoUrl?: string
    productId?: string
    href?: string
    text?: string
    title?: string
    subtitle?: string
    price?: string
    description?: string
    mediaScale?: number
  }
}

const HOTSPOT_WIDTH_RATIO = 0.62
const HOTSPOT_HEIGHT_RATIO = 0.78
function clampManualScale(value: number | undefined) {
  if (!Number.isFinite(value)) return 1
  return Math.min(2, Math.max(0.5, value as number))
}

export default function MediaTile({
  tile,
  hoverEffect = 'product_media',
  textColor = '#ffffff',
  list = 'pool',
  poolStartTs,
}: MediaTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const [productMedia, setProductMedia] = useState<{
    front?: string
    back?: string
    hoverVideo?: string
    audio?: boolean
    name?: string
    category?: string
    price?: number
  } | null>(null)
  const [hovering, setHovering] = useState(false)
  const [variantUrls, setVariantUrls] = useState<string[]>([])
  const [variantIndex, setVariantIndex] = useState(0)
  const rawSwap = (tile as any).swapIntervalSec ?? 0.6
  const swapSec = typeof rawSwap === 'string' ? parseFloat(String(rawSwap).replace(',', '.')) : rawSwap
  const swapMs = Math.max(100, Math.round((Number.isFinite(swapSec) ? swapSec : 0.6) * 1000))

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          el.play().catch(() => {})
        } else {
          el.pause()
        }
      })
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const fetchProduct = async () => {
      if (tile.type !== 'product' || !tile.productId) return
      try {
        const res = await fetch(`${API_BASE}/products/${tile.productId}`)
        const json = await res.json()
        if (json?.success && json?.data) {
          setProductMedia({
            front: json.data.frontImage || json.data.images?.[0],
            back: json.data.backImage || null,
            hoverVideo: json.data.hoverVideo || null,
            audio: json.data.videoAudioEnabled || false,
            name: json.data.name,
            category: json.data.category,
            price: Number(json.data.price),
          })
          const variants: string[] = []
          const frontImage = json.data.frontImage || json.data.images?.[0]
          const backImage = json.data.backImage
          if (frontImage) variants.push(frontImage)
          if (backImage) variants.push(backImage)
          if (variants.length > 0) setVariantUrls(variants)
        }
      } catch {}
    }
    void fetchProduct()
  }, [tile.type, tile.productId])

  const variantsKey = JSON.stringify((tile as any).variants || [])
  const explicitVariants = Array.isArray((tile as any).variants)
    ? ((tile as any).variants as string[]).filter((url): url is string => Boolean(url && typeof url === 'string'))
    : []
  useEffect(() => {
    if (tile.type === 'product') return
    setVariantUrls(explicitVariants)
  }, [tile.type, variantsKey])

  const isPool = list === 'pool'
  const effectiveHover = hoverEffect

  useEffect(() => {
    if (!isPool || effectiveHover !== 'swap' || variantUrls.length < 2) return
    const tickMs = 250
    const id = setInterval(() => {
      const base = poolStartTs || 0
      const elapsed = Date.now() - base
      const idx = Math.floor(elapsed / swapMs) % variantUrls.length
      setVariantIndex(idx)
    }, tickMs)
    return () => clearInterval(id)
  }, [isPool, effectiveHover, variantUrls.length, swapMs, poolStartTs])

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const frame = frameRef.current
    if (!frame) return

    const rect = frame.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    const radiusX = rect.width * HOTSPOT_WIDTH_RATIO * 0.5
    const radiusY = rect.height * HOTSPOT_HEIGHT_RATIO * 0.5
    const normalizedX = (x - rect.width / 2) / Math.max(radiusX, 1)
    const normalizedY = (y - rect.height / 2) / Math.max(radiusY, 1)
    const insideHotspot = (normalizedX * normalizedX) + (normalizedY * normalizedY) <= 1

    setHovering(insideHotspot)
  }

  const handlePointerLeave = () => {
    setHovering(false)
  }

  const interactiveHover = effectiveHover === 'none' ? false : hovering
  const commonMediaClass = 'absolute inset-0 h-full w-full object-contain transition-[opacity,filter,transform] duration-300 ease-out'
  const hoverScale = interactiveHover ? 1.02 : 1
  const manualScale = clampManualScale(tile.mediaScale)
  const displayTitle = tile.type === 'product'
    ? (productMedia?.name || tile.title)
    : tile.title
  const displaySubtitle = tile.type === 'product'
    ? (tile.subtitle || productMedia?.category || tile.subtitle)
    : tile.subtitle
  const displayPrice = tile.type === 'product'
    ? (productMedia?.price !== undefined ? formatUsd(productMedia.price) : tile.price)
    : tile.price
  const tileHref = tile.href || (tile.type === 'product' && tile.productId ? `/product/${tile.productId}` : undefined)

  const getImageStyle = (opacity: number) => {
    const composedScale = manualScale * hoverScale
    return {
      opacity,
      filter: 'none',
      objectPosition: '50% 50%',
      transform: `scale(${composedScale.toFixed(4)})`,
    }
  }

  const Wrapper = ({ children }: { children: ReactNode }) => (
    <div
      className={
        tile.type === 'landscape'
          ? 'relative w-full aspect-video break-inside-avoid overflow-hidden bg-transparent'
          : tile.type === 'vertical'
            ? 'relative w-full aspect-[3/4] break-inside-avoid overflow-hidden bg-transparent'
            : 'relative w-full aspect-square break-inside-avoid overflow-hidden bg-transparent'
      }
    >
      {children}
      {(tile.text || displayTitle || displaySubtitle || displayPrice) && (
        <div className="absolute bottom-4 left-4 right-4 px-0 py-0">
          {displayTitle && <div className="text-sm tracking-wide" style={{ color: textColor }}>{displayTitle}</div>}
          {displaySubtitle && <div className="text-xs" style={{ color: textColor }}>{displaySubtitle}</div>}
          {tile.description && <div className="text-xs mt-1" style={{ color: textColor }}>{tile.description}</div>}
          {displayPrice && <div className="text-xs mt-2" style={{ color: textColor }}>{displayPrice}</div>}
        </div>
      )}
    </div>
  )

  const Content = () => {
    if (tile.type === 'product' && productMedia) {
      const showVideo = effectiveHover === 'video_first' && interactiveHover && productMedia.hoverVideo
      if (showVideo) {
        return (
          <video
            ref={videoRef}
            src={productMedia.hoverVideo}
            muted={!productMedia.audio}
            loop
            playsInline
            className={commonMediaClass}
            style={{ opacity: 1, filter: 'none', transform: `scale(${(manualScale * hoverScale).toFixed(4)})` }}
          />
        )
      }
      if (effectiveHover === 'swap' && variantUrls.length > 1) {
        const activeIdx = variantIndex
        return (
          <div className="absolute inset-0">
            {variantUrls.map((url, idx) => (
              <img
                key={`${tile.id}-var-${idx}`}
                src={url}
                alt=""
                loading="lazy"
                decoding="async"
                className={commonMediaClass}
                style={getImageStyle(idx === activeIdx ? 1 : 0)}
              />
            ))}
          </div>
        )
      }

      const front = productMedia.front || ''
      const back = productMedia.back || null
      if ((effectiveHover === 'product_media' || effectiveHover === 'video_first') && back) {
        return (
          <div className="absolute inset-0">
            <img
              src={front}
              alt=""
              loading="lazy"
              decoding="async"
              className={commonMediaClass}
              style={getImageStyle(interactiveHover ? 0 : 1)}
            />
            <img
              src={back}
              alt=""
              loading="lazy"
              decoding="async"
              className={commonMediaClass}
              style={getImageStyle(interactiveHover ? 1 : 0)}
            />
          </div>
        )
      }
      return (
        <img
          src={front}
          alt=""
          loading="lazy"
          decoding="async"
          className={commonMediaClass}
          style={getImageStyle(1)}
        />
      )
    }

    const primary = tile.mediaUrl || explicitVariants[0] || ''
    const back = tile.backMediaUrl || explicitVariants[1] || null
    const showHoverVideo = effectiveHover === 'video_first' && interactiveHover && tile.hoverVideoUrl
    if (showHoverVideo) {
      return (
        <video
          ref={videoRef}
          src={tile.hoverVideoUrl}
          muted
          preload="metadata"
          loop
          playsInline
          className={commonMediaClass}
          style={{ opacity: 1, filter: 'none', transform: `scale(${(manualScale * hoverScale).toFixed(4)})` }}
        />
      )
    }

    if (effectiveHover === 'swap' && variantUrls.length > 1) {
      const activeIdx = variantIndex
      return (
        <div className="absolute inset-0">
          {variantUrls.map((url, idx) => (
            <img
              key={`${tile.id}-var-${idx}`}
              src={url}
              alt=""
              loading="lazy"
              decoding="async"
              className={commonMediaClass}
              style={getImageStyle(idx === activeIdx ? 1 : 0)}
            />
          ))}
        </div>
      )
    }

    if ((effectiveHover === 'product_media' || effectiveHover === 'video_first') && back) {
      return (
        <div className="absolute inset-0">
          <img
            src={primary}
            alt=""
            loading="lazy"
            decoding="async"
            className={commonMediaClass}
            style={getImageStyle(interactiveHover ? 0 : 1)}
          />
          <img
            src={back}
            alt=""
            loading="lazy"
            decoding="async"
            className={commonMediaClass}
            style={getImageStyle(interactiveHover ? 1 : 0)}
          />
        </div>
      )
    }

    if (tile.type === 'video') {
      return (
        <video
          ref={videoRef}
          src={primary}
          muted
          preload="metadata"
          loop
          playsInline
          className={commonMediaClass}
          style={{ opacity: 1, filter: 'none', transform: `scale(${(manualScale * hoverScale).toFixed(4)})` }}
        />
      )
    }

    return (
      <img
        src={primary}
        alt=""
        loading="lazy"
        decoding="async"
        className={commonMediaClass}
        style={getImageStyle(1)}
      />
    )
  }

  const Inner = (
    <Wrapper>
      <motion.div
        ref={frameRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        animate={{ scale: interactiveHover ? 1.015 : 1 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="absolute inset-0"
        style={{ transformOrigin: 'center' }}
      >
        <Content />
      </motion.div>
    </Wrapper>
  )

  if (tileHref) {
    return (
      <a href={tileHref} className="block">
        {Inner}
      </a>
    )
  }

  return <div>{Inner}</div>
}
