import { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Heart } from 'lucide-react'
import axios from 'axios'
import NotifyMeModal from './NotifyMeModal'
import { API_BASE } from '../config'
import { formatUsd } from '../utils/price'

const API_URL = API_BASE

interface ProductCardProps {
  product: any
  index: number
  onClick: () => void
  user?: any
  token?: string
}

export default function ProductCard({ product, index, onClick, user, token }: ProductCardProps) {
  const [isHovering, setIsHovering] = useState(false)
  const [showBackImage, setShowBackImage] = useState(false)
  const [backReady, setBackReady] = useState(false)
  const [isInWishlist, setIsInWishlist] = useState(false)
  const [wishlistLoading, setWishlistLoading] = useState(false)
  const [showNotifyModal, setShowNotifyModal] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const backImageTimeoutRef = useRef<number>()

  // Check wishlist status on mount
  useEffect(() => {
    if (user && token && product.id) {
      axios.get(`${API_URL}/wishlist/check/${product.id}`, {
        withCredentials: true,
      }).then(res => {
        if (res.data.success) setIsInWishlist(res.data.inWishlist)
      }).catch(() => { })
    }
  }, [user, token, product.id])

  const frontImage = product.frontImage || product.images[0]
  const hoverVideo = product.hoverVideo || null
  const backImage = product.backImage || product.images[1] || frontImage
  const productImageAlt = product.imageAlt || `${product.name} product image`
  const hasHoverVideo = !!hoverVideo
  const hasBackImage = !!backImage && backImage !== frontImage
  const hoverMode = hasBackImage ? 'back_image' : hasHoverVideo ? 'video' : 'none'

  useEffect(() => {
    if (backImage) {
      setBackReady(false)
      const img = new Image()
      img.onload = () => setBackReady(true)
      img.onerror = () => setBackReady(false)
      img.src = backImage
    } else {
      setBackReady(false)
    }
    return () => {
      if (backImageTimeoutRef.current) {
        clearTimeout(backImageTimeoutRef.current)
      }
    }
  }, [backImage])

  const handleMouseEnter = () => {
    setIsHovering(true)
    setShowBackImage(false)

    if (hoverMode === 'video' && videoRef.current) {
      videoRef.current.currentTime = 0
      videoRef.current.play().catch(err => console.log('Video play failed:', err))
    } else if (hoverMode === 'back_image') {
      backImageTimeoutRef.current = setTimeout(() => {
        setShowBackImage(backReady)
      }, 100)
    }
  }

  const handleMouseLeave = () => {
    setIsHovering(false)
    if (videoRef.current) {
      videoRef.current.pause()
    }
    // Return to front image immediately when leaving
    setShowBackImage(false)
    if (backImageTimeoutRef.current) {
      clearTimeout(backImageTimeoutRef.current)
    }
  }

  const handleNotifyClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setShowNotifyModal(true)
  }

  // Text effect component
  const ProductName = () => {
    const effect = product.textEffect || 'none'
    const color = product.textEffectColor || '#000000' // Default to black for white theme

    const effectClasses: Record<string, string> = {
      none: '',
      fire: 'animate-pulse text-orange-500',
      ice: 'text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.5)]',
      lightning: 'text-yellow-300 drop-shadow-[0_0_15px_rgba(253,224,71,0.8)] animate-pulse',
      glow: 'animate-pulse drop-shadow-[0_0_20px_rgba(255,255,255,0.8)]',
      neon: 'text-pink-500 drop-shadow-[0_0_10px_rgba(236,72,153,0.8)] animate-pulse',
      glitch: 'animate-bounce',
      gradient: 'bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 bg-clip-text text-transparent',
      '3d': 'drop-shadow-[2px_2px_0px_rgba(0,0,0,0.5)]',
      wave: 'animate-pulse',
      sparkle: 'animate-pulse drop-shadow-[0_0_15px_rgba(255,255,255,0.6)]',
    }

    return (
      <h3
        className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${effectClasses[effect] || ''}`}
        style={effect === 'none' ? { color: 'black' } : {}}
      >
        {product.name}
      </h3>
    )
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="group cursor-pointer bg-white relative h-full flex flex-col border border-black"
        onClick={onClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="relative overflow-hidden w-full aspect-[3/4]">
          {/* Front Image */}
          <motion.img
            src={frontImage}
            alt={productImageAlt}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover scale-[0.7]"
            animate={{
              opacity: (hoverMode === 'video' && isHovering) || (hoverMode === 'back_image' && showBackImage) ? 0 : 1,
              scale: isHovering ? 0.75 : 0.7 // Maintains relative hover zoom
            }}
            transition={{ duration: 0.4 }}
          />

          {/* Hover Video */}
          {hasHoverVideo && hoverMode === 'video' && (
            <motion.video
              ref={videoRef}
              src={hoverVideo}
              muted={!product.videoAudioEnabled}
              preload="metadata"
              loop
              playsInline
              className="absolute inset-0 w-full h-full object-cover"
              animate={{
                opacity: isHovering ? 1 : 0,
              }}
              transition={{ duration: 0.3 }}
            />
          )}

          {/* Back Image */}
          {hasBackImage && hoverMode === 'back_image' && (
            <motion.img
              src={backImage}
              alt={`${productImageAlt} back view`}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover scale-[0.7]"
              animate={{
                opacity: showBackImage ? 1 : 0,
                scale: isHovering && showBackImage ? 0.75 : 0.7
              }}
              transition={{ duration: 0.3 }}
            />
          )}

          {/* Hover Overlay */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-all duration-300" />

          {/* Low Stock Badge */}
          {product.inStock && product.stockQuantity > 0 && product.stockQuantity < 5 && (
            <div className="absolute top-2 left-2 bg-white border border-black text-black px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide z-10">
              ONLY {product.stockQuantity} LEFT
            </div>
          )}

          {/* Wishlist Heart Button - Top Right */}
          {user && (
            <button
              onClick={async (e) => {
                e.stopPropagation()
                if (wishlistLoading || !token) return
                setWishlistLoading(true)
                try {
                  if (isInWishlist) {
                    await axios.delete(`${API_URL}/wishlist/${product.id}`, {
                      withCredentials: true,
                    })
                    setIsInWishlist(false)
                  } else {
                    await axios.post(`${API_URL}/wishlist/${product.id}`, {}, {
                      withCredentials: true,
                    })
                    setIsInWishlist(true)
                  }
                } catch (err) {
                  console.error('Wishlist error:', err)
                } finally {
                  setWishlistLoading(false)
                }
              }}
              className="absolute top-2 right-2 p-1.5 text-black hover:scale-110 transition-transform z-20"
            >
              <Heart size={16} strokeWidth={1.5} fill={isInWishlist ? 'currentColor' : 'none'} className={isInWishlist ? 'text-black' : 'text-black'} />
            </button>
          )}
        </div>

        <div className="p-4 text-center bg-white flex flex-col items-center justify-start flex-grow">
          <ProductName />
          {/* Colors line */}
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
            {product.variants?.length ? `${product.variants.length} COLORS` : '1 COLOR'}
          </p>
          {product.inStock ? (
            <p className="text-xs font-bold text-black tracking-wide">{formatUsd(product.price)}</p>
          ) : (
            <button
              onClick={handleNotifyClick}
              className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mt-0.5 hover:text-blue-800 hover:underline transition-colors"
            >
              NOTIFY ME
            </button>
          )}
        </div>
      </motion.div>

      {/* Notify Me Modal */}
      <NotifyMeModal
        isOpen={showNotifyModal}
        onClose={() => setShowNotifyModal(false)}
        productId={product.id}
        productName={product.name}
      />
    </>
  )
}
