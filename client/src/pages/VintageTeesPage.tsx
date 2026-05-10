import { useEffect, useMemo, useState, type WheelEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ShoppingBag, X } from 'lucide-react'
import { API_BASE } from '../config'
import { formatUsd } from '../utils/price'
import PromoDiscountBanner from '../components/PromoDiscountBanner'

type VintageProduct = {
  id: string
  name: string
  description?: string
  price: number
  category: string
  images?: string[]
  frontImage?: string | null
  backImage?: string | null
  stockQuantity?: number
  inStock?: boolean
  hasVariants?: boolean
  variantCount?: number
}

type ProductVariant = {
  id: string
  color: string
  colorCode?: string
  size: string
  stockQuantity: number
  imageUrl?: string
}

type VintageTeesPageProps = {
  products: VintageProduct[]
  productsLoaded: boolean
  cartCount: number
  onOpenCart: () => void
  onAddToCart: (product: VintageProduct & {
    variantId?: string
    selectedColor?: string
    selectedSize?: string
    colorCode?: string
  }) => void
}

type VintagePreviewItem = {
  id: string
  label: string
  title: string
  description: string
  image: string
}

type VintageContent = {
  heroTitle: string
  heroCopy: string
  detailsEyebrow: string
  detailsTitle: string
  detailsDescription: string
  reelTitle: string
  reelDescription: string
  releaseEyebrow: string
  releaseTitle: string
  releaseDescription: string
  concepts: VintagePreviewItem[]
}

type SortOption = 'featured' | 'price-low' | 'price-high' | 'name-asc' | 'name-desc'
type StockFilter = 'all' | 'in-stock' | 'sold-out'

const vintagePreviewItems: VintagePreviewItem[] = [
  {
    id: 'helmet-airbrush',
    label: 'Vintage Tee 01',
    title: 'Helmet Airbrush Tee',
    description: 'Track art, scratched visor light, and worn-cotton texture on a race-night graphic tee.',
    image: '/showcase-assets/product-front.svg',
  },
  {
    id: 'helmet-detail',
    label: 'Vintage Tee 02',
    title: 'Pit Wall Detail Tee',
    description: 'A high-contrast back graphic with deep black, blue glow, and worn-in print energy.',
    image: '/showcase-assets/product-detail.svg',
  },
  {
    id: 'track-resilience',
    label: 'Vintage Tee 03',
    title: 'Track Resilience Tee',
    description: 'A vintage motorsport tee layout with a clean front hit and oversized back artwork.',
    image: '/showcase-assets/product-back.svg',
  },
]

const defaultVintageContent: VintageContent = {
  heroTitle: 'Vintage Tees',
  heroCopy: 'Limited RESILIENT vintage tees built around race-night graphics, worn cotton texture, and clean everyday fits.',
  detailsEyebrow: 'Product Details',
  detailsTitle: 'Built Around the Graphic',
  detailsDescription: 'Close-up artwork, print detail, and product framing for the vintage tee release.',
  reelTitle: 'Release Motion',
  reelDescription: 'Race-night texture, close product detail, and vintage tee artwork in motion.',
  releaseEyebrow: 'Release Notes',
  releaseTitle: 'Made for the vintage run.',
  releaseDescription: 'Track-inspired artwork, soft vintage styling, and a focused release built for collectors who want the graphic first.',
  concepts: vintagePreviewItems,
}

function normalizeVintageContent(value: Partial<VintageContent>): VintageContent {
  return {
    ...defaultVintageContent,
    ...value,
    concepts: Array.isArray(value.concepts) ? value.concepts.map((item, index) => ({
      id: item.id || `concept-${index + 1}`,
      label: item.label || `Vintage Tee ${String(index + 1).padStart(2, '0')}`,
      title: item.title || 'Vintage Tee',
      description: item.description || '',
      image: item.image || '',
    })) : defaultVintageContent.concepts,
  }
}

function getProductImage(product: VintageProduct) {
  return product.frontImage || product.images?.[0] || product.backImage || ''
}

function getFrontPreview(product: VintageProduct) {
  return product.frontImage || product.images?.[0] || product.backImage || ''
}

function getBackPreview(product: VintageProduct) {
  return product.backImage || product.images?.[1] || ''
}

function hasDistinctBackPreview(product: VintageProduct) {
  const frontImage = getFrontPreview(product)
  const backImage = getBackPreview(product)
  return Boolean(frontImage && backImage && frontImage !== backImage)
}

function isSoldOut(product: VintageProduct) {
  return product.inStock === false || Number(product.stockQuantity || 0) <= 0
}

function CollectionProductCard({
  product,
  onQuickView,
}: {
  product: VintageProduct
  onQuickView: (product: VintageProduct) => void
}) {
  const frontImage = getFrontPreview(product)
  const backImage = getBackPreview(product)
  const showFrontBack = hasDistinctBackPreview(product)
  const soldOut = isSoldOut(product)

  return (
    <button
      type="button"
      onClick={() => onQuickView(product)}
      className="group text-left"
    >
      <div className="relative overflow-hidden bg-[#f1f1f1]">
        <div className="relative aspect-[1/1.18] overflow-hidden p-4 sm:p-5">
          {frontImage && showFrontBack ? (
            <>
              <img
                src={frontImage}
                alt={`${product.name} front`}
                loading="lazy"
                decoding="async"
                className="absolute left-1/2 top-1/2 h-[88%] w-[88%] -translate-x-1/2 -translate-y-1/2 scale-[1.03] object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.08)] transition-[opacity,transform] duration-300 group-hover:scale-[1.06] group-hover:opacity-0 group-focus-visible:scale-[1.06] group-focus-visible:opacity-0"
              />
              <img
                src={backImage}
                alt={`${product.name} back`}
                loading="lazy"
                decoding="async"
                className="absolute left-1/2 top-1/2 h-[88%] w-[88%] -translate-x-1/2 -translate-y-1/2 scale-[1.03] object-contain opacity-0 drop-shadow-[0_12px_20px_rgba(0,0,0,0.08)] transition-[opacity,transform] duration-300 group-hover:scale-[1.06] group-hover:opacity-100 group-focus-visible:scale-[1.06] group-focus-visible:opacity-100"
              />
            </>
          ) : frontImage ? (
            <img
              src={frontImage}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="absolute left-1/2 top-1/2 h-[88%] w-[88%] -translate-x-1/2 -translate-y-1/2 scale-[1.03] object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.08)] transition-transform duration-300 group-hover:scale-[1.06]"
            />
          ) : (
            <div className="grid h-full w-full place-items-center">
              <img
                src="/main-logo.png"
                alt="RESILIENT"
                loading="lazy"
                decoding="async"
                className="h-12 w-auto opacity-65"
              />
            </div>
          )}
        </div>
        {soldOut && (
          <div className="absolute right-3 top-3 bg-white/92 px-2 py-1 text-[10px] font-medium tracking-[0.08em] text-black">
            Sold Out
          </div>
        )}
      </div>
      <div className="grid gap-1 bg-white px-0 pt-3">
        <h3 className="text-[11px] uppercase leading-4 tracking-[0.02em] text-black sm:text-[12px]">
          {product.name}
        </h3>
        <p className="text-[12px] leading-5 text-black">
          From {formatUsd(product.price)}
        </p>
      </div>
    </button>
  )
}

function ProductQuickView({
  product,
  onClose,
  onAddToCart,
  onOpenCart,
}: {
  product: VintageProduct
  onClose: () => void
  onAddToCart: VintageTeesPageProps['onAddToCart']
  onOpenCart: () => void
}) {
  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [variantsLoading, setVariantsLoading] = useState(false)
  const [selectedColor, setSelectedColor] = useState('')
  const [selectedSize, setSelectedSize] = useState('')
  const [added, setAdded] = useState(false)
  const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front')
  const [zoomLevel, setZoomLevel] = useState(1)
  const [imagePan, setImagePan] = useState({ x: 0, y: 0 })

  useEffect(() => {
    let cancelled = false

    async function fetchVariants() {
      setVariantsLoading(true)
      try {
        const response = await fetch(`${API_BASE}/products/${product.id}/variants`)
        const data = await response.json()
        if (!cancelled && data?.success) {
          setVariants(data.data || [])
        }
      } catch {
        if (!cancelled) setVariants([])
      } finally {
        if (!cancelled) setVariantsLoading(false)
      }
    }

    setVariants([])
    setSelectedColor('')
    setSelectedSize('')
    setAdded(false)
    setPreviewSide('front')
    setZoomLevel(1)
    setImagePan({ x: 0, y: 0 })
    fetchVariants()

    return () => {
      cancelled = true
    }
  }, [product.id])

  const colors = useMemo(() => {
    const seen = new Set<string>()
    return variants.filter((variant) => {
      if (seen.has(variant.color)) return false
      seen.add(variant.color)
      return true
    })
  }, [variants])

  const sizes = useMemo(() => {
    return variants
      .filter((variant) => !selectedColor || variant.color === selectedColor)
      .map((variant) => variant.size)
      .filter((size, index, list) => list.indexOf(size) === index)
  }, [selectedColor, variants])

  const selectedVariant = variants.find((variant) => variant.color === selectedColor && variant.size === selectedSize)
  const frontImage = selectedVariant?.imageUrl || getFrontPreview(product)
  const backImage = getBackPreview(product)
  const hasBackPreview = hasDistinctBackPreview(product)
  const displayImage = previewSide === 'back' && hasBackPreview ? backImage : frontImage
  const hasVariants = Boolean(product.hasVariants || variants.length > 0)
  const soldOut = isSoldOut(product)
  const canAdd = hasVariants
    ? Boolean(selectedVariant && selectedVariant.stockQuantity > 0)
    : !soldOut

  const clampZoom = (value: number) => Math.min(4, Math.max(1, Number(value.toFixed(2))))
  const zoomIn = () => setZoomLevel((current) => clampZoom(current + 0.25))
  const zoomOut = () => setZoomLevel((current) => clampZoom(current - 0.25))
  const resetZoom = () => setZoomLevel(1)
  const handleImageWheel = (event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault()
    const delta = event.deltaY > 0 ? -0.25 : 0.25
    setZoomLevel((current) => clampZoom(current + delta))
  }

  const handleAddToBag = () => {
    if (!canAdd) return

    onAddToCart({
      ...product,
      images: frontImage ? [frontImage] : product.images || [],
      variantId: selectedVariant?.id,
      selectedColor: selectedVariant?.color,
      selectedSize: selectedVariant?.size,
      colorCode: selectedVariant?.colorCode,
    })
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1600)
  }

  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto bg-black/40 px-4 py-6 backdrop-blur-sm md:px-6 md:py-10" role="dialog" aria-modal="true">
      <button type="button" className="fixed inset-0 cursor-default" onClick={onClose} aria-label="Close product quick view" />
      <div className="relative mx-auto grid max-w-6xl overflow-hidden bg-white shadow-[0_24px_80px_rgba(0,0,0,0.18)] lg:grid-cols-[1.05fr_0.95fr]">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-20 grid h-11 w-11 place-items-center bg-white text-black transition-colors hover:text-black/60"
          aria-label="Close"
        >
          <X size={20} />
        </button>

        <div className="relative min-h-[28rem] border-b border-black/10 bg-[#faf8f4] p-5 lg:border-b-0 lg:border-r md:min-h-[42rem] md:p-8">
          {displayImage ? (
            <div
              className="relative flex h-full min-h-[26rem] items-center justify-center overflow-hidden"
              onWheel={handleImageWheel}
            >
              <img
                src={displayImage}
                alt={previewSide === 'back' && hasBackPreview ? `${product.name} back` : product.name}
                className="h-full max-h-[74vh] w-full cursor-zoom-in object-contain transition-transform duration-150 ease-out"
                loading="eager"
                decoding="async"
                style={{
                  transform: `scale(${zoomLevel})`,
                  transformOrigin: 'center center',
                  translate: `${imagePan.x}px ${imagePan.y}px`,
                }}
              />
              {hasBackPreview && (
                <div className="absolute left-4 top-4 z-20 flex items-center gap-2 rounded-full border border-black/10 bg-white/90 p-1 shadow-sm backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={() => setPreviewSide('front')}
                    className={`rounded-full px-4 py-2 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
                      previewSide === 'front'
                        ? 'bg-black text-white'
                        : 'text-black/55 hover:text-black'
                    }`}
                  >
                    Front
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSide('back')}
                    className={`rounded-full px-4 py-2 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
                      previewSide === 'back'
                        ? 'bg-black text-white'
                        : 'text-black/55 hover:text-black'
                    }`}
                  >
                    Back
                  </button>
                </div>
              )}

              <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-black/10 bg-white/90 p-1 shadow-sm backdrop-blur-sm">
                <button
                  type="button"
                  onClick={zoomOut}
                  className="grid h-9 w-9 place-items-center rounded-full text-sm font-medium text-black/70 transition-colors hover:bg-black hover:text-white"
                  aria-label="Zoom out"
                >
                  -
                </button>
                <button
                  type="button"
                  onClick={resetZoom}
                  className="min-w-11 rounded-full px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-black/60 transition-colors hover:bg-black hover:text-white"
                  aria-label="Reset zoom"
                >
                  {Math.round(zoomLevel * 100)}%
                </button>
                <button
                  type="button"
                  onClick={zoomIn}
                  className="grid h-9 w-9 place-items-center rounded-full text-sm font-medium text-black/70 transition-colors hover:bg-black hover:text-white"
                  aria-label="Zoom in"
                >
                  +
                </button>
              </div>
            </div>
          ) : (
            <div className="grid h-full min-h-[30rem] place-items-center">
              <img
                src="/main-logo.png"
                alt="RESILIENT"
                className="h-16 w-auto opacity-70"
                loading="eager"
                decoding="async"
              />
            </div>
          )}
        </div>

        <div className="grid content-between gap-8 p-6 md:p-10">
          <div>
            <p className="text-[11px] font-medium tracking-[0.16em] text-black/40">Vintage Tee</p>
            <h2 className="mt-4 text-4xl font-medium leading-[0.92] tracking-[-0.03em] text-black md:text-6xl">
              {product.name}
            </h2>
            <p className="mt-5 text-xl font-medium text-black">{formatUsd(product.price)}</p>
            {product.description && (
              <p className="mt-6 max-w-xl text-sm leading-7 text-black/65">{product.description}</p>
            )}
          </div>

          <div className="grid gap-6">
            {variantsLoading && (
              <p className="text-xs font-medium tracking-[0.18em] text-black/45">Loading sizes</p>
            )}

            {hasVariants && colors.length > 0 && (
              <div>
                <p className="mb-3 text-xs font-medium tracking-[0.16em] text-black/55">Color</p>
                <div className="flex flex-wrap gap-2">
                  {colors.map((variant) => (
                    <button
                      key={variant.color}
                      type="button"
                      onClick={() => {
                        setSelectedColor(variant.color)
                        setSelectedSize('')
                      }}
                      className={`border px-4 py-3 text-xs font-medium tracking-[0.08em] transition-colors ${
                        selectedColor === variant.color
                          ? 'border-black bg-black text-white'
                          : 'border-black/15 bg-white text-black hover:border-black'
                      }`}
                    >
                      {variant.color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {hasVariants && selectedColor && (
              <div>
                <p className="mb-3 text-xs font-medium tracking-[0.16em] text-black/55">Size</p>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((size) => {
                    const variant = variants.find((item) => item.color === selectedColor && item.size === size)
                    const inStock = Boolean(variant && variant.stockQuantity > 0)
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!inStock}
                        onClick={() => setSelectedSize(size)}
                        className={`min-w-14 border px-4 py-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:border-black/10 disabled:text-black/20 ${
                          selectedSize === size
                            ? 'border-black bg-black text-white'
                            : 'border-black/15 bg-white text-black hover:border-black'
                        }`}
                      >
                        {size}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleAddToBag}
                disabled={!canAdd}
                className="inline-flex flex-1 items-center justify-center gap-3 border border-black bg-black px-6 py-4 text-xs font-medium tracking-[0.16em] text-white transition-colors hover:bg-[#2d2d2d] disabled:cursor-not-allowed disabled:bg-black/20 disabled:text-black/35"
              >
                {added ? 'Added' : variantsLoading ? 'Loading Sizes' : hasVariants && !selectedSize ? 'Select Size' : soldOut ? 'Sold Out' : 'Add To Bag'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onOpenCart()
                }}
                className="inline-flex items-center justify-center gap-3 border border-black/15 bg-white px-6 py-4 text-xs font-medium tracking-[0.16em] text-black transition-colors hover:border-black"
              >
                Open Bag
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function StoryCard({ item, featured = false }: { item: VintagePreviewItem; featured?: boolean }) {
  return (
    <article className={`overflow-hidden border border-black/10 bg-white ${featured ? 'lg:col-span-2' : ''}`}>
      <div className={`relative overflow-hidden bg-[#efebe2] ${featured ? 'aspect-[16/10]' : 'aspect-[4/5]'}`}>
        <img
          src={item.image}
          alt={item.title}
          loading={featured ? 'eager' : 'lazy'}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.02]"
        />
      </div>
      <div className="grid gap-3 border-t border-black/10 px-5 py-5 md:px-6 md:py-6">
        <p className="text-[10px] font-black uppercase tracking-[0.28em] text-black/45">{item.label}</p>
        <h3 className="text-2xl font-black uppercase leading-none tracking-[-0.03em] text-black md:text-3xl">
          {item.title}
        </h3>
        <p className="text-sm leading-7 text-black/65">{item.description}</p>
      </div>
    </article>
  )
}

function MotionCard({
  title,
  description,
  src,
}: {
  title: string
  description: string
  src: string
}) {
  return (
    <article className="overflow-hidden border border-black/10 bg-white">
      <div className="aspect-video bg-[#efebe2]">
        <video
          className="h-full w-full object-cover"
          src={src}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />
      </div>
      <div className="grid gap-3 border-t border-black/10 px-5 py-5 md:px-6 md:py-6">
        <p className="text-[10px] font-black uppercase tracking-[0.28em] text-black/45">Motion</p>
        <h3 className="text-2xl font-black uppercase leading-none tracking-[-0.03em] text-black md:text-3xl">
          {title}
        </h3>
        <p className="text-sm leading-7 text-black/65">{description}</p>
      </div>
    </article>
  )
}

export default function VintageTeesPage({
  products,
  productsLoaded,
  cartCount,
  onOpenCart,
  onAddToCart,
}: VintageTeesPageProps) {
  const [quickViewProduct, setQuickViewProduct] = useState<VintageProduct | null>(null)
  const [vintageContent, setVintageContent] = useState<VintageContent>(defaultVintageContent)
  const [sortBy, setSortBy] = useState<SortOption>('featured')
  const [stockFilter, setStockFilter] = useState<StockFilter>('all')

  const visibleProducts = useMemo(() => {
    const filtered = products.filter((product) => {
      if (stockFilter === 'in-stock') return !isSoldOut(product)
      if (stockFilter === 'sold-out') return isSoldOut(product)
      return true
    })

    const sorted = [...filtered]
    switch (sortBy) {
      case 'price-low':
        sorted.sort((left, right) => left.price - right.price)
        break
      case 'price-high':
        sorted.sort((left, right) => right.price - left.price)
        break
      case 'name-asc':
        sorted.sort((left, right) => left.name.localeCompare(right.name))
        break
      case 'name-desc':
        sorted.sort((left, right) => right.name.localeCompare(left.name))
        break
      default:
        break
    }

    return sorted
  }, [products, sortBy, stockFilter])

  useEffect(() => {
    let cancelled = false

    async function fetchVintageContent() {
      try {
        const response = await fetch(`${API_BASE}/content/vintage_tees_content`)
        const data = await response.json()
        if (!cancelled && data?.success && data?.data?.value) {
          setVintageContent(normalizeVintageContent(JSON.parse(data.data.value)))
        }
      } catch {
        if (!cancelled) setVintageContent(defaultVintageContent)
      }
    }

    void fetchVintageContent()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!quickViewProduct) return

    const previousOverflow = document.body.style.overflow
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQuickViewProduct(null)
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [quickViewProduct])

  return (
    <div className="min-h-screen bg-[#f5f1ea] text-black">
      <PromoDiscountBanner />
      <div className="border-b border-black/10 bg-white px-4 py-3 text-center text-[10px] font-medium tracking-[0.16em] text-black/60 sm:text-[11px]">
        Vintage Tees Exclusive Access
      </div>

      <header className="sticky top-0 z-40 border-b border-black/10 bg-white/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-[92rem] grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 py-4 lg:px-8">
          <div className="flex items-center">
            <Link to="/" className="text-[11px] font-medium text-black/60 transition-colors hover:text-black">
              Back Home
            </Link>
          </div>

          <div className="flex items-center justify-center">
            <img
              src="/rslntstudiosblacklightningbold.png"
              alt="RSLNT Studios"
              loading="lazy"
              decoding="async"
              className="h-[26px] w-auto sm:h-[30px]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onOpenCart}
              className="relative inline-flex h-11 w-11 items-center justify-center text-black transition-colors hover:text-black/60"
              aria-label="Open cart"
            >
              <ShoppingBag size={18} />
              {cartCount > 0 && (
                <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-black px-1 text-[10px] font-black text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="bg-white pb-20">
        <section id="vintage-shop">
          <div className="mx-auto max-w-[92rem] px-4 py-8 lg:px-8 lg:py-12">
            <div className="grid gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
              <div>
                <h1 className="text-[clamp(2.2rem,5vw,3.6rem)] font-medium leading-[0.96] tracking-[-0.03em] text-black">
                  {vintageContent.heroTitle}
                </h1>
              </div>

              <div className="grid gap-2 justify-items-start md:justify-items-end">
                <div className="flex items-center gap-3 text-[12px] text-[#7c6548]">
                  <span>Sort by:</span>
                  <select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as SortOption)}
                    className="min-h-8 border-0 bg-white px-0 pr-6 text-[12px] text-[#7c6548] outline-none"
                  >
                    <option value="featured">Featured</option>
                    <option value="name-asc">Alphabetically, A-Z</option>
                    <option value="name-desc">Alphabetically, Z-A</option>
                    <option value="price-low">Price, low to high</option>
                    <option value="price-high">Price, high to low</option>
                  </select>
                  <span className="pl-4 text-[12px] text-[#7c6548]">
                    {productsLoaded ? `${visibleProducts.length} products` : 'Loading products'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {([
                    ['all', 'All'],
                    ['in-stock', 'In Stock'],
                    ['sold-out', 'Sold Out'],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setStockFilter(value)}
                      className={`text-[11px] transition-colors ${
                        stockFilter === value
                          ? 'text-black underline underline-offset-4'
                          : 'text-black/45 hover:text-black'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {!productsLoaded ? (
              <div className="grid gap-x-6 gap-y-12 pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="grid gap-0">
                    <div className="aspect-[1/1.2] animate-pulse bg-[#f1f1f1]" />
                    <div className="h-16 animate-pulse bg-white" />
                  </div>
                ))}
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="grid gap-8 pt-8">
                <div className="border border-black/10 bg-white px-6 py-8">
                  <p className="text-[11px] font-medium tracking-[0.16em] text-black/45">Vintage Release</p>
                  <h3 className="mt-3 text-3xl font-medium leading-none tracking-[-0.04em] text-black sm:text-4xl">
                    No products match this view yet.
                  </h3>
                  <p className="mt-4 max-w-2xl text-sm leading-7 text-black/65">
                    Adjust the stock filter or publish more vintage tees in admin.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid gap-x-6 gap-y-12 pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visibleProducts.map((product) => (
                  <CollectionProductCard
                    key={product.id}
                    product={product}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {quickViewProduct && (
        <ProductQuickView
          product={quickViewProduct}
          onClose={() => setQuickViewProduct(null)}
          onAddToCart={onAddToCart}
          onOpenCart={onOpenCart}
        />
      )}
    </div>
  )
}
