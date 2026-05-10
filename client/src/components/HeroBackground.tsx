import { useState, useEffect, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface HeroBackgroundProps {
  backgroundMedia: any[]
  backgroundType: string
  layerEffect: string
  splitEffect: string
  transitionInterval: number
  blendMode: string
  overlayOpacity: number
  animationType: string
}

export default function HeroBackground({
  backgroundMedia,
  backgroundType,
  layerEffect,
  splitEffect,
  transitionInterval,
  blendMode,
  overlayOpacity,
  animationType
}: HeroBackgroundProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({})
  const [lastGoodIndex, setLastGoodIndex] = useState<number | null>(null)
  const [splitParts, setSplitParts] = useState<any[]>([])
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([])

  // Auto-advance for slideshow
  useEffect(() => {
    if (backgroundMedia.length <= 1) return

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % backgroundMedia.length)
    }, transitionInterval * 1000)

    return () => clearInterval(interval)
  }, [backgroundMedia.length, transitionInterval])

  // Preload media and track readiness
  const backgroundMediaKey = JSON.stringify(backgroundMedia.map((m: any) => m?.id || m?.url))
  useEffect(() => {
    const map: Record<string, boolean> = {}
    const loaders: Promise<void>[] = []
    backgroundMedia.forEach((m: any) => {
      if (!m || !m.url) return
      loaders.push(new Promise((resolve) => {
        if (m.type === 'image') {
          const img = new Image()
          img.onload = () => { map[m.id || m.url] = true; resolve() }
          img.onerror = () => { map[m.id || m.url] = false; resolve() }
          img.src = m.url
        } else {
          const vid = document.createElement('video')
          const done = () => { map[m.id || m.url] = true; resolve() }
          const fail = () => { map[m.id || m.url] = false; resolve() }
          vid.addEventListener('loadeddata', done, { once: true })
          vid.addEventListener('error', fail, { once: true })
          vid.src = m.url
          vid.load()
        }
      }))
    })
    Promise.all(loaders).then(() => setLoadedMap(map))
  }, [backgroundMediaKey])


  // Setup split effect
  useEffect(() => {
    if (splitEffect === 'none' || !backgroundMedia[currentIndex]) {
      setSplitParts([])
      return
    }

    const parts = getSplitParts(splitEffect)
    setSplitParts(parts)
  }, [splitEffect, currentIndex])

  const nextRenderableIndex = useMemo(() => {
    const len = backgroundMedia.length
    if (len === 0) return null

    let idx = currentIndex
    for (let i = 0; i < len; i += 1) {
      const media = backgroundMedia[idx]
      const key = media?.id || media?.url
      if (key && loadedMap[key] === true) {
        return idx
      }
      idx = (idx + 1) % len
    }

    return null
  }, [backgroundMedia, currentIndex, loadedMap])

  useEffect(() => {
    if (nextRenderableIndex !== null && nextRenderableIndex !== lastGoodIndex) {
      setLastGoodIndex(nextRenderableIndex)
    }
  }, [lastGoodIndex, nextRenderableIndex])

  const getSplitParts = (effect: string) => {
    switch (effect) {
      case 'vertical-2':
        return [
          { x: 0, y: 0, width: 50, height: 100 },
          { x: 50, y: 0, width: 50, height: 100 }
        ]
      case 'vertical-3':
        return [
          { x: 0, y: 0, width: 33.33, height: 100 },
          { x: 33.33, y: 0, width: 33.33, height: 100 },
          { x: 66.66, y: 0, width: 33.34, height: 100 }
        ]
      case 'horizontal-2':
        return [
          { x: 0, y: 0, width: 100, height: 50 },
          { x: 0, y: 50, width: 100, height: 50 }
        ]
      case 'grid-4':
        return [
          { x: 0, y: 0, width: 50, height: 50 },
          { x: 50, y: 0, width: 50, height: 50 },
          { x: 0, y: 50, width: 50, height: 50 },
          { x: 50, y: 50, width: 50, height: 50 }
        ]
      case 'grid-9':
        return [
          { x: 0, y: 0, width: 33.33, height: 33.33 },
          { x: 33.33, y: 0, width: 33.33, height: 33.33 },
          { x: 66.66, y: 0, width: 33.34, height: 33.33 },
          { x: 0, y: 33.33, width: 33.33, height: 33.33 },
          { x: 33.33, y: 33.33, width: 33.33, height: 33.33 },
          { x: 66.66, y: 33.33, width: 33.34, height: 33.33 },
          { x: 0, y: 66.66, width: 33.33, height: 33.34 },
          { x: 33.33, y: 66.66, width: 33.33, height: 33.34 },
          { x: 66.66, y: 66.66, width: 33.34, height: 33.34 }
        ]
      case 'diagonal':
        return [
          { x: 0, y: 0, width: 100, height: 100, clipPath: 'polygon(0 0, 100% 0, 0 100%)' },
          { x: 0, y: 0, width: 100, height: 100, clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }
        ]
      case 'radial':
        return [
          { x: 0, y: 0, width: 100, height: 100, clipPath: 'circle(40% at 50% 50%)' },
          { x: 0, y: 0, width: 100, height: 100, clipPath: 'circle(70% at 50% 50%)' }
        ]
      default:
        return []
    }
  }

  const getAnimationVariants = () => {
    switch (animationType) {
      case 'fadeIn':
        return { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
      case 'slideUp':
        return { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '-100%' } }
      case 'slideDown':
        return { initial: { y: '-100%' }, animate: { y: 0 }, exit: { y: '100%' } }
      case 'slideLeft':
        return { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '-100%' } }
      case 'slideRight':
        return { initial: { x: '-100%' }, animate: { x: 0 }, exit: { x: '100%' } }
      case 'zoomIn':
        return { initial: { scale: 0 }, animate: { scale: 1 }, exit: { scale: 2 } }
      case 'zoomOut':
        return { initial: { scale: 2 }, animate: { scale: 1 }, exit: { scale: 0 } }
      default:
        return { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    }
  }

  const getLayerAnimation = (index: number) => {
    if (layerEffect === 'random-fade') {
      return {
        opacity: index === currentIndex ? 1 : 0,
        transition: { duration: 1 }
      }
    }
    if (layerEffect === 'parallax-multi') {
      return {
        y: index * 20,
        scale: 1 + (index * 0.1)
      }
    }
    return {}
  }

  const renderMedia = (media: any, index: number, part?: any) => {
    const style: any = {
      mixBlendMode: blendMode,
      opacity: index === 0 ? 1 : overlayOpacity,
    }

    if (part) {
      style.position = 'absolute'
      style.left = `${part.x}%`
      style.top = `${part.y}%`
      style.width = `${part.width}%`
      style.height = `${part.height}%`
      style.objectFit = 'cover'
      if (part.clipPath) {
        style.clipPath = part.clipPath
      }
    }

    if (media.type === 'video') {
      return (
        <video
          ref={(el) => videoRefs.current[index] = el}
          src={media.url}
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
          style={style}
        />
      )
    }

    return (
      <motion.img
        src={media.url}
        alt=""
        className="w-full h-full object-cover"
        style={style}
        animate={layerEffect === 'ken-burns' ? {
          scale: [1, 1.2],
          x: [0, -50],
          y: [0, -30]
        } : getLayerAnimation(index)}
        transition={layerEffect === 'ken-burns' ? {
          duration: 20,
          repeat: Infinity,
          repeatType: 'reverse'
        } : undefined}
      />
    )
  }

  if (!backgroundMedia || backgroundMedia.length === 0) {
    return (
      <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 to-black" />
    )
  }

  // Split effect rendering
  if (splitParts.length > 0) {
    return (
      <div className="absolute inset-0 overflow-hidden">
        {splitParts.map((part, partIndex) => (
          <AnimatePresence key={partIndex} mode="wait">
            <motion.div
              className="absolute"
              style={{
                left: `${part.x}%`,
                top: `${part.y}%`,
                width: `${part.width}%`,
                height: `${part.height}%`,
                clipPath: part.clipPath
              }}
              {...getAnimationVariants()}
              transition={{ duration: 0.8, delay: partIndex * 0.1 }}
            >
              {renderMedia(backgroundMedia[currentIndex], 0)}
            </motion.div>
          </AnimatePresence>
        ))}
        <div className="absolute inset-0 bg-black/50" />
      </div>
    )
  }

  // Multi-layer rendering
  if (layerEffect === 'random-fade' || layerEffect === 'parallax-multi') {
    return (
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 to-black" />
        {backgroundMedia.map((media, index) => (
          <motion.div
            key={media.id}
            className="absolute inset-0"
            animate={getLayerAnimation(index)}
          >
            {renderMedia(media, index)}
          </motion.div>
        ))}
        <div className="absolute inset-0 bg-black/50" />
      </div>
    )
  }

  // Single/slideshow rendering
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 to-black" />
      <AnimatePresence>
        {nextRenderableIndex !== null ? (
          <motion.div
            key={nextRenderableIndex}
            className="absolute inset-0"
            {...getAnimationVariants()}
            transition={{ duration: 0.8 }}
          >
            {renderMedia(backgroundMedia[nextRenderableIndex], 0)}
          </motion.div>
        ) : lastGoodIndex !== null ? (
          <motion.div
            key={`last-${lastGoodIndex}`}
            className="absolute inset-0"
            {...getAnimationVariants()}
            transition={{ duration: 0.8 }}
          >
            {renderMedia(backgroundMedia[lastGoodIndex], 0)}
          </motion.div>
        ) : null}
      </AnimatePresence>
      <div className="absolute inset-0 bg-black" style={{ opacity: overlayOpacity }} />
    </div>
  )
}
