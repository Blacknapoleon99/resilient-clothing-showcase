import { useEffect, useState, useRef } from 'react'
import { motion } from 'framer-motion'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { API_BASE } from '../config'
import { ArrowLeft, ShoppingCart, Share2, Heart, Ruler, Moon, Sun } from 'lucide-react'
import ProductReviews from '../components/ProductReviews'
import SizeGuideModal from '../components/SizeGuideModal'
import RelatedProducts from '../components/RelatedProducts'
import PromoDiscountBanner from '../components/PromoDiscountBanner'
import { trackEvent, trackProductView } from '../utils/analytics'
import { formatUsd } from '../utils/price'
import { applySeo, buildProductSeo, getProductImageAlt, loadSeoSettings } from '../utils/seo'

interface Product {
    id: string
    name: string
    description: string
    price: number
    category: string
    images: string[]
    features: string[]
    frontImage?: string
    backImage?: string
    hoverVideo?: string
    stockQuantity: number
    inStock: boolean
    imageAlt?: string
}

interface ApprovedReviewSummary {
    averageRating: string | null
    totalReviews: number
    reviews: Array<{
        rating: number
        comment?: string
        authorName?: string
        createdAt?: string
    }>
}

interface Variant {
    id: string
    productId: string
    color: string
    colorCode?: string
    size: string
    stockQuantity: number
    imageUrl?: string
}

interface CartProduct extends Product {
    variantId?: string
    selectedSize?: string
    selectedColor?: string
}

interface ProductPageProps {
    onAddToCart: (product: CartProduct) => void
    cartCount: number
    onOpenCart: () => void
    initialProduct?: Product
    user?: any
    token?: string | null
}

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']
const PRODUCT_STAGE_BACKGROUND_KEY = 'rslnt_product_stage_background'

export default function ProductPage({ onAddToCart, cartCount, onOpenCart, initialProduct, user, token }: ProductPageProps) {
    const { productId } = useParams<{ productId: string }>()
    const navigate = useNavigate()
    const [product, setProduct] = useState<Product | null>(initialProduct || null)
    const [loading, setLoading] = useState(!initialProduct)
    const [error, setError] = useState('')
    const [selectedImageIndex, setSelectedImageIndex] = useState(0)
    const [addedToCart, setAddedToCart] = useState(false)
    const [showSizeGuide, setShowSizeGuide] = useState(false)
    const [stageBackground, setStageBackground] = useState<'light' | 'black'>(() => {
        try {
            return localStorage.getItem(PRODUCT_STAGE_BACKGROUND_KEY) === 'black' ? 'black' : 'light'
        } catch {
            return 'light'
        }
    })
    const [productImageAlt, setProductImageAlt] = useState(initialProduct?.imageAlt || '')

    // Variant state
    const [variants, setVariants] = useState<Variant[]>([])
    const [selectedColor, setSelectedColor] = useState<string>('')
    const [selectedSize, setSelectedSize] = useState<string>('')
    const [variantsLoading, setVariantsLoading] = useState(false)

    // Hover state for front/back image switching
    const [isHovering, setIsHovering] = useState(false)
    const [showBackImage, setShowBackImage] = useState(false)
    const [backReady, setBackReady] = useState(false)
    const backImageTimeoutRef = useRef<number>()
    const notifyInputRef = useRef<HTMLInputElement>(null)

    // Notify Me state
    const [notifyEmail, setNotifyEmail] = useState('')
    const [notifyStatus, setNotifyStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
    const [notifyMessage, setNotifyMessage] = useState('')

    useEffect(() => {
        if (productId) {
            fetchProduct(productId)
        }
    }, [productId])

    // Fetch variants when product is loaded
    useEffect(() => {
        const pid = product?.id || productId
        if (pid) {
            fetchVariants(pid)
        }
    }, [product?.id, productId])

    // Track product view for analytics
    useEffect(() => {
        if (product?.id) {
            trackProductView(product.id, product.name)
            let cancelled = false
            void Promise.all([
                loadSeoSettings(API_BASE),
                fetchApprovedReviewSummary(product.id),
            ]).then(([settings, reviewSummary]) => {
                if (cancelled) return
                setProductImageAlt(getProductImageAlt(settings, product))
                applySeo(buildProductSeo(settings, product, reviewSummary || undefined))
            })
            return () => {
                cancelled = true
            }
        }
    }, [product])

    const fetchApprovedReviewSummary = async (id: string): Promise<ApprovedReviewSummary | null> => {
        try {
            const res = await axios.get(`${API_BASE}/reviews/${id}`)
            if (res.data?.success) {
                return res.data.data
            }
        } catch {
            // Review schema is optional; omit it if approved review data is unavailable.
        }
        return null
    }

    const fetchProduct = async (id: string) => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/products/${id}`)
            if (res.data.success) {
                setProduct(res.data.data)
            } else {
                setError('Product not found')
            }
        } catch (err) {
            setError('Failed to load product')
        } finally {
            setLoading(false)
        }
    }

    const fetchVariants = async (id: string) => {
        try {
            setVariantsLoading(true)
            const res = await axios.get(`${API_BASE}/products/${id}/variants`)
            if (res.data.success) {
                setVariants(res.data.data)
                // Auto-select first available color
                const colors = getUniqueColors(res.data.data)
                if (colors.length > 0) {
                    setSelectedColor(colors[0].name)
                }
            }
        } catch (err) {
            console.error('Failed to fetch variants:', err)
        } finally {
            setVariantsLoading(false)
        }
    }

    // Get unique colors from variants
    const getUniqueColors = (vars: Variant[]) => {
        const colorMap = new Map<string, string>()
        vars.forEach(v => {
            if (!colorMap.has(v.color)) {
                colorMap.set(v.color, v.colorCode || '#808080')
            }
        })
        return Array.from(colorMap.entries()).map(([name, code]) => ({ name, code }))
    }

    // Get available sizes for selected color
    const getAvailableSizes = () => {
        if (!selectedColor) return []
        return variants.filter(v => v.color === selectedColor)
    }

    // Get current selected variant
    const getSelectedVariant = (): Variant | undefined => {
        return variants.find(v => v.color === selectedColor && v.size === selectedSize)
    }

    // Check if a size is in stock for selected color
    const isSizeInStock = (size: string) => {
        const variant = variants.find(v => v.color === selectedColor && v.size === size)
        return variant && variant.stockQuantity > 0
    }

    const handleAddToCart = () => {
        if (product) {
            const selectedVariant = getSelectedVariant()
            const cartProduct: CartProduct = {
                ...product,
                variantId: selectedVariant?.id,
                selectedSize: selectedSize || undefined,
                selectedColor: selectedColor || undefined,
            }
            onAddToCart(cartProduct)
            setAddedToCart(true)
            setTimeout(() => setAddedToCart(false), 2000)
        }
    }

    const hasVariants = variants.length > 0
    const uniqueColors = getUniqueColors(variants)
    const selectedVariant = getSelectedVariant()
    const canAddToCart = !hasVariants || (selectedColor && selectedSize && selectedVariant && selectedVariant.stockQuantity > 0)
    const totalInventory = hasVariants
        ? variants.reduce((sum, variant) => sum + Math.max(variant.stockQuantity || 0, 0), 0)
        : Math.max(product?.stockQuantity || 0, 0)
    const inventoryLabel = totalInventory > 0
        ? totalInventory <= 5
            ? `Low stock: ${totalInventory} left`
            : 'Ready to ship'
        : 'Currently sold out'

    const handleShare = async () => {
        const url = window.location.href
        if (navigator.share) {
            try {
                await navigator.share({ title: product?.name, url })
            } catch { }
        } else {
            navigator.clipboard.writeText(url)
            alert('Link copied to clipboard!')
        }
    }

    // Handle Notify Me subscription
    const handleNotifyMe = async () => {
        if (!notifyEmail || !product) return
        setNotifyStatus('loading')
        try {
            // Get the first out-of-stock variant for the selected color
            const outOfStockVariant = variants.find(v => v.color === selectedColor && v.stockQuantity === 0)
            const res = await axios.post(`${API_BASE}/stock-notifications/subscribe`, {
                email: notifyEmail,
                productId: product.id,
                variantId: outOfStockVariant?.id,
            })
            if (res.data.success) {
                setNotifyStatus('success')
                setNotifyMessage(res.data.message || "You'll be notified when it's back!")
            } else {
                setNotifyStatus('error')
                setNotifyMessage(res.data.error || 'Something went wrong')
            }
        } catch (err: any) {
            setNotifyStatus('error')
            setNotifyMessage(err.response?.data?.error || 'Failed to subscribe')
        }
    }

    // Preload back image for smooth hover transition
    useEffect(() => {
        if (product?.backImage) {
            const img = new Image()
            img.onload = () => setBackReady(true)
            img.onerror = () => setBackReady(false)
            img.src = product.backImage
        }
        return () => {
            if (backImageTimeoutRef.current) {
                clearTimeout(backImageTimeoutRef.current)
            }
        }
    }, [product?.backImage])

    const handleMainImageMouseEnter = () => {
        if (!product?.backImage) return
        setIsHovering(true)
        setShowBackImage(false)
        // Delay showing back image for smooth effect
        backImageTimeoutRef.current = window.setTimeout(() => {
            setShowBackImage(true)
        }, 100)
    }

    const handleMainImageMouseLeave = () => {
        setIsHovering(false)
        setShowBackImage(false)
        if (backImageTimeoutRef.current) {
            clearTimeout(backImageTimeoutRef.current)
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-white text-black flex items-center justify-center">
                <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                    className="w-12 h-12 border-4 border-black border-t-transparent rounded-full"
                />
            </div>
        )
    }

    if (error || !product) {
        return (
            <div className="min-h-screen bg-white text-black flex items-center justify-center flex-col gap-4">
                <h1 className="text-2xl font-bold">Product Not Found</h1>
                <p className="text-gray-500">{error}</p>
                <button
                    onClick={() => navigate('/')}
                    className="px-6 py-3 bg-black text-white font-bold hover:bg-gray-800"
                >
                    Go Home
                </button>
            </div>
        )
    }

    // Collect all images including variant images
    const variantImages = variants
        .filter(v => v.imageUrl)
        .reduce((acc, v) => {
            // Only add unique images, preferring first image per color
            if (!acc.some(img => img.url === v.imageUrl)) {
                acc.push({ url: v.imageUrl!, color: v.color })
            }
            return acc
        }, [] as { url: string; color: string }[])

    const allImages = [
        product.frontImage,
        product.backImage,
        ...(product.images || []),
        ...variantImages.map(v => v.url)
    ].filter(Boolean) as string[]

    // Get current display image (switches to variant image when color is selected)
    const getCurrentDisplayImage = (): string => {
        if (selectedColor) {
            const variantImg = variantImages.find(v => v.color === selectedColor)
            if (variantImg) return variantImg.url
        }
        return allImages[selectedImageIndex] || product.frontImage || ''
    }

    const currentDisplayImage = getCurrentDisplayImage()
    const isBlackStage = stageBackground === 'black'
    const imageAlt = productImageAlt || product.imageAlt || `${product.name} product image by RESILIENT`

    const handleStageBackgroundChange = (next: 'light' | 'black') => {
        setStageBackground(next)
        try {
            localStorage.setItem(PRODUCT_STAGE_BACKGROUND_KEY, next)
        } catch {
            // Storage can be unavailable in private browsing.
        }
        void trackEvent('product_stage_background_toggle', {
            productId: product.id,
            pagePath: `/product/${product.id}`,
            metadata: {
                productName: product.name,
                stageBackground: next,
            },
        })
    }

    return (
        <div className="min-h-screen bg-white text-black">
            {/* Header */}
            <header className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-sm border-b border-gray-100">
                <PromoDiscountBanner />
                <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
                    <button
                        onClick={() => navigate(-1)}
                        className="flex items-center gap-2 hover:text-gray-600 transition-colors"
                    >
                        <ArrowLeft size={20} />
                        <span>Back</span>
                    </button>

                    <button
                        onClick={() => navigate('/')}
                        className="text-2xl font-black"
                    >
                        RESILIENT
                    </button>

                    <button
                        onClick={onOpenCart}
                        className="relative"
                    >
                        <ShoppingCart size={24} />
                        {cartCount > 0 && (
                            <span className="absolute -top-2 -right-2 bg-black text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
                                {cartCount}
                            </span>
                        )}
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className="pt-32 pb-16 px-4 sm:px-6 sm:pt-36">
                <div className="mx-auto max-w-7xl">
                    <section className="overflow-hidden border border-zinc-200 bg-white">
                        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(380px,0.85fr)]">
                            <div className={`border-b border-zinc-200 p-4 sm:p-6 lg:border-b-0 lg:border-r lg:p-8 ${isBlackStage ? 'bg-[#050505]' : 'bg-[linear-gradient(180deg,#fafafa_0%,#f2f2f2_100%)]'}`}>
                                <div className={`mb-4 flex items-center justify-between border px-4 py-3 backdrop-blur-sm ${isBlackStage ? 'border-zinc-700 bg-black/70' : 'border-zinc-200 bg-white/80'}`}>
                                    <div>
                                        <p className={`text-[11px] font-bold uppercase tracking-[0.24em] ${isBlackStage ? 'text-zinc-400' : 'text-zinc-500'}`}>{product.category}</p>
                                        <p className={`mt-1 text-sm font-medium ${isBlackStage ? 'text-zinc-100' : 'text-zinc-700'}`}>{product.name}</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="text-right">
                                            <p className={`text-[11px] font-bold uppercase tracking-[0.24em] ${isBlackStage ? 'text-zinc-400' : 'text-zinc-500'}`}>Product Stage</p>
                                            <p className={`mt-1 text-sm font-medium ${isBlackStage ? 'text-zinc-100' : 'text-zinc-700'}`}>{isBlackStage ? 'Black Preview' : 'Studio Preview'}</p>
                                        </div>
                                        <div className={`flex border ${isBlackStage ? 'border-zinc-700 bg-zinc-950' : 'border-zinc-200 bg-white'}`} aria-label="Product stage background">
                                            <button
                                                type="button"
                                                onClick={() => handleStageBackgroundChange('light')}
                                                className={`flex h-9 w-9 items-center justify-center transition-colors ${!isBlackStage ? 'bg-black text-white' : 'text-zinc-400 hover:text-white'}`}
                                                aria-label="Use light product background"
                                                title="Light background"
                                            >
                                                <Sun size={16} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleStageBackgroundChange('black')}
                                                className={`flex h-9 w-9 items-center justify-center transition-colors ${isBlackStage ? 'bg-white text-black' : 'text-zinc-500 hover:text-black'}`}
                                                aria-label="Use black product background"
                                                title="Black background"
                                            >
                                                <Moon size={16} />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className={`group aspect-[4/5] relative cursor-pointer overflow-hidden border ${isBlackStage ? 'border-zinc-700 bg-[#050505] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]' : 'border-zinc-300 bg-[#f3f4f6] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.7)]'}`}
                                        onMouseEnter={handleMainImageMouseEnter}
                                        onMouseLeave={handleMainImageMouseLeave}
                                    >
                                        <div className={`pointer-events-none absolute inset-0 ${isBlackStage ? 'bg-[radial-gradient(circle_at_center,_rgba(64,64,64,0.82)_0%,_rgba(20,20,20,0.92)_42%,_rgba(0,0,0,1)_100%)]' : 'bg-[radial-gradient(circle_at_center,_rgba(255,255,255,0.92)_0%,_rgba(255,255,255,0.78)_38%,_rgba(229,231,235,0.92)_100%)]'}`} />
                                        <div className={`pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t ${isBlackStage ? 'from-white/10 via-white/0 to-transparent' : 'from-black/10 via-black/0 to-transparent'}`} />
                                        <div className={`pointer-events-none absolute inset-5 border ${isBlackStage ? 'border-white/10' : 'border-white/70'}`} />
                                        {allImages.length > 0 ? (
                                            <>
                                                <motion.img
                                                    src={currentDisplayImage}
                                                    alt={imageAlt}
                                                    loading="lazy"
                                                    className={`relative z-10 w-full h-full object-contain px-8 py-10 ${isBlackStage ? 'drop-shadow-[0_28px_34px_rgba(0,0,0,0.65)]' : 'drop-shadow-[0_24px_30px_rgba(0,0,0,0.12)]'}`}
                                                    animate={{
                                                        opacity: showBackImage ? 0 : 1,
                                                        scale: isHovering ? 0.82 : 0.78
                                                    }}
                                                    transition={{ duration: 0.3 }}
                                                />

                                                {selectedImageIndex === 0 && product.backImage && (
                                                    <motion.img
                                                        src={product.backImage}
                                                        alt={`${imageAlt} back view`}
                                                        loading="lazy"
                                                        className={`absolute inset-0 z-10 w-full h-full object-contain px-8 py-10 ${isBlackStage ? 'drop-shadow-[0_28px_34px_rgba(0,0,0,0.65)]' : 'drop-shadow-[0_24px_30px_rgba(0,0,0,0.12)]'}`}
                                                        animate={{
                                                            opacity: showBackImage ? 1 : 0,
                                                            scale: showBackImage ? 0.82 : 0.78
                                                        }}
                                                        transition={{ duration: 0.3 }}
                                                    />
                                                )}

                                                {selectedImageIndex === 0 && product.backImage && (
                                                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                                        <span className={`w-2 h-2 rounded-full transition-colors ${!showBackImage ? 'bg-white' : 'bg-white/40'}`} />
                                                        <span className={`w-2 h-2 rounded-full transition-colors ${showBackImage ? 'bg-white' : 'bg-white/40'}`} />
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-gray-500">
                                                No image
                                            </div>
                                        )}
                                    </motion.div>

                                    {allImages.length > 1 && (
                                        <div className="flex gap-3 overflow-x-auto pb-2">
                                            {allImages.map((img, idx) => (
                                                <button
                                                    key={idx}
                                                    onClick={() => setSelectedImageIndex(idx)}
                                                    className={`flex-shrink-0 overflow-hidden border bg-[#f3f4f6] transition-colors ${selectedImageIndex === idx ? 'border-black' : 'border-zinc-200 hover:border-zinc-400'
                                                        }`}
                                                    aria-label={`View image ${idx + 1}`}
                                                >
                                                    <div className="flex h-24 w-24 items-center justify-center border border-white/80 bg-[linear-gradient(180deg,#f7f7f7_0%,#ededed_100%)] p-1.5">
                                                        <img src={img} alt={`${imageAlt} thumbnail ${idx + 1}`} loading="lazy" className="h-full w-full object-contain" />
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-8 p-6 sm:p-8 lg:p-10">
                        <div className="space-y-5 border-b border-zinc-200 pb-6">
                            <div className="flex flex-wrap gap-2">
                                <span className="border border-zinc-200 bg-zinc-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-600">
                                    {product.category}
                                </span>
                                <span className="border border-zinc-200 bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-600">
                                    {inventoryLabel}
                                </span>
                            </div>

                            <div>
                                <h1 className="text-4xl font-black tracking-tight text-black sm:text-5xl">{product.name}</h1>
                                <div className="mt-4 flex items-end gap-4">
                                    <p className="text-3xl font-black text-black sm:text-4xl">{formatUsd(product.price)}</p>
                                    <p className="pb-1 text-sm font-medium uppercase tracking-[0.18em] text-zinc-500">Tax calculated at checkout</p>
                                </div>
                            </div>

                            <p className="max-w-xl text-base leading-7 text-zinc-600">{product.description}</p>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div className="border border-zinc-200 bg-zinc-50 px-4 py-4">
                                    <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-500">Delivery</p>
                                    <p className="mt-2 text-sm font-medium text-zinc-800">Ships with live checkout rates</p>
                                </div>
                                <div className="border border-zinc-200 bg-zinc-50 px-4 py-4">
                                    <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-500">Checkout</p>
                                    <p className="mt-2 text-sm font-medium text-zinc-800">Guest checkout and Stripe supported</p>
                                </div>
                                <div className="border border-zinc-200 bg-zinc-50 px-4 py-4">
                                    <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-500">Preview</p>
                                    <p className="mt-2 text-sm font-medium text-zinc-800">Transparent PNG studio render</p>
                                </div>
                            </div>
                        </div>

                        {/* Color Selector */}
                        {hasVariants && uniqueColors.length > 0 && (
                            <div className="border border-zinc-200 bg-white p-5">
                                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide">Color: <span className="font-normal text-gray-500">{selectedColor}</span></h3>
                                <div className="flex gap-2 flex-wrap">
                                    {uniqueColors.map(({ name, code }) => {
                                        const isHalfHalf = code.includes('/')
                                        const [color1, color2] = isHalfHalf ? code.split('/') : [code, code]
                                        return (
                                            <button
                                                key={name}
                                                onClick={() => {
                                                    setSelectedColor(name)
                                                    setSelectedSize('') // Reset size when color changes
                                                }}
                                                className={`w-10 h-10 rounded-full border transition-all overflow-hidden ${selectedColor === name ? 'border-black scale-110 ring-1 ring-black ring-offset-2' : 'border-gray-300 hover:border-gray-400'
                                                    }`}
                                                title={name}
                                                style={isHalfHalf ? {
                                                    background: `linear-gradient(135deg, ${color1} 50%, ${color2} 50%)`
                                                } : {
                                                    backgroundColor: code
                                                }}
                                            />
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Size Selector */}
                        {hasVariants && selectedColor && (
                            <div className="border border-zinc-200 bg-white p-5">
                                <div className="mb-3 flex items-center justify-between gap-4">
                                    <h3 className="text-sm font-bold uppercase tracking-wide">Size: <span className="font-normal text-gray-500">{selectedSize || 'Select a size'}</span></h3>
                                    <button
                                        onClick={() => setShowSizeGuide(true)}
                                        className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 transition-colors hover:text-black"
                                    >
                                        <Ruler size={16} />
                                        Size guide
                                    </button>
                                </div>
                                <div className="flex gap-2 flex-wrap">
                                    {SIZES.map(size => {
                                        const sizeVariant = variants.find(v => v.color === selectedColor && v.size === size)
                                        const inStock = sizeVariant && sizeVariant.stockQuantity > 0
                                        const lowStock = sizeVariant && sizeVariant.stockQuantity > 0 && sizeVariant.stockQuantity <= 3
                                        return (
                                            <button
                                                key={size}
                                                onClick={() => inStock && setSelectedSize(size)}
                                                disabled={!sizeVariant || !inStock}
                                                className={`px-6 py-3 border font-bold text-sm transition-all ${!sizeVariant || !inStock
                                                    ? 'border-gray-100 text-gray-300 cursor-not-allowed bg-gray-50'
                                                    : selectedSize === size
                                                        ? 'border-black bg-black text-white'
                                                        : 'border-gray-200 text-black hover:border-black'
                                                    }`}
                                            >
                                                {size}
                                                {lowStock && <span className="text-xs text-orange-500 ml-1">({sizeVariant?.stockQuantity})</span>}
                                            </button>
                                        )
                                    })}
                                </div>
                                {selectedVariant && selectedVariant.stockQuantity <= 5 && selectedVariant.stockQuantity > 0 && (
                                    <p className="text-orange-400 text-sm mt-2">Only {selectedVariant.stockQuantity} left in stock!</p>
                                )}
                            </div>
                        )}

                        {/* Notify Me - appears when selected color has out-of-stock sizes OR product is generally out of stock */}
                        {((hasVariants && selectedColor && variants.some(v => v.color === selectedColor && v.stockQuantity === 0)) || (!hasVariants && product.stockQuantity === 0)) && (
                            <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                                {notifyStatus === 'success' ? (
                                    <p className="text-green-600 text-sm font-medium text-center">{notifyMessage}</p>
                                ) : (
                                    <>
                                        <p className="text-sm text-gray-600 mb-2">Sold out... Get notified when it's back:</p>
                                        <div className="flex gap-2">
                                            <input
                                                ref={notifyInputRef}
                                                type="email"
                                                placeholder="Enter your email"
                                                value={notifyEmail}
                                                onChange={(e) => setNotifyEmail(e.target.value)}
                                                className="flex-1 px-3 py-2 border border-gray-200 text-sm focus:outline-none focus:border-black"
                                            />
                                            <button
                                                onClick={handleNotifyMe}
                                                disabled={!notifyEmail || notifyStatus === 'loading'}
                                                className="px-4 py-2 bg-black text-white text-sm font-bold hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed"
                                            >
                                                {notifyStatus === 'loading' ? '...' : 'NOTIFY ME'}
                                            </button>
                                        </div>
                                        {notifyStatus === 'error' && <p className="text-red-500 text-xs mt-1">{notifyMessage}</p>}
                                    </>
                                )}
                            </div>
                        )}

                        {/* Features */}
                        {product.features && product.features.length > 0 && (
                            <div className="border border-zinc-200 bg-zinc-50 p-5">
                                <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-black">Features</h3>
                                <ul className="space-y-2">
                                    {product.features.map((feature, idx) => (
                                        <li key={idx} className="flex items-center gap-2 text-gray-600">
                                            <span className="w-1.5 h-1.5 bg-black rounded-full" />
                                            {feature}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Actions */}
                        <div className="border border-zinc-200 bg-white p-5">
                            <div className="mb-4 flex items-center justify-between gap-4">
                                <div>
                                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500">Purchase</p>
                                    <p className="mt-1 text-sm text-zinc-600">
                                        {hasVariants ? 'Choose your color and size, then add to bag.' : 'This item is ready to add to bag.'}
                                    </p>
                                </div>
                                {!hasVariants && (
                                    <button
                                        onClick={() => setShowSizeGuide(true)}
                                        className="hidden items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 transition-colors hover:text-black sm:inline-flex"
                                    >
                                        <Ruler size={16} />
                                        Size guide
                                    </button>
                                )}
                            </div>

                            <div className="flex gap-4">
                                {(variants.length > 0 && variants.every(v => v.stockQuantity === 0)) || (!hasVariants && product.stockQuantity === 0) || (hasVariants && selectedVariant && selectedVariant.stockQuantity === 0) ? (
                                    <motion.button
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={() => notifyInputRef.current?.focus()}
                                        className="flex-1 py-4 font-bold bg-black text-white hover:bg-gray-800 transition-colors uppercase tracking-widest"
                                    >
                                        NOTIFY ME
                                    </motion.button>
                                ) : (
                                    <motion.button
                                        whileHover={canAddToCart ? { scale: 1.02 } : {}}
                                        whileTap={canAddToCart ? { scale: 0.98 } : {}}
                                        onClick={handleAddToCart}
                                        disabled={hasVariants && !canAddToCart}
                                        className={`flex-1 py-4 font-bold transition-colors uppercase tracking-widest ${addedToCart
                                            ? 'bg-green-500 text-white'
                                            : hasVariants && !canAddToCart
                                                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                                : 'bg-black text-white hover:bg-gray-800'
                                            }`}
                                    >
                                        {addedToCart ? 'ADDED TO CART' : hasVariants && !selectedSize ? 'SELECT SIZE' : 'ADD TO CART'}
                                    </motion.button>
                                )}

                                <button
                                    onClick={handleShare}
                                    className="px-4 border border-gray-200 hover:border-black transition-colors"
                                    aria-label="Share product"
                                >
                                    <Share2 size={20} />
                                </button>
                                <button
                                    onClick={() => setShowSizeGuide(true)}
                                    className="px-4 border border-gray-200 hover:border-black transition-colors flex items-center gap-2"
                                    aria-label="Open size guide"
                                >
                                    <Ruler size={20} />
                                </button>
                            </div>
                        </div>
                            </div>
                        </div>
                    </section>

                {/* Reviews Section */}
                {product && productId && (
                    <ProductReviews productId={productId} token={token || null} user={user} />
                )}

                {/* Related Products */}
                {product && productId && (
                    <RelatedProducts
                        currentProductId={productId}
                        category={product.category}
                        onProductClick={(p) => navigate(`/product/${p.id}`)}
                    />
                )}
                </div>
            </main>

            {/* Size Guide Modal */}
            <SizeGuideModal isOpen={showSizeGuide} onClose={() => setShowSizeGuide(false)} />
        </div>
    )
}
