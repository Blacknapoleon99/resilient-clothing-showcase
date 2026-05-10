import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Package, FileText, Settings, Plus, Edit2, Trash2, Save, Image as ImageIcon, Home, Mail, Layers, ShoppingBag, Percent, Star, BarChart3, RotateCcw, Truck, Search, ChevronDown } from 'lucide-react'
import axios from 'axios'
import { API_BASE } from '../config'
import MediaLibrary from '../components/admin/MediaLibrary'
import MediaUploadZone from '../components/admin/MediaUploadZone'
import MediaSelector from '../components/admin/MediaSelector'
import HeroContentEditor from '../components/admin/HeroContentEditor'
import HomeGridEditor from '../components/admin/HomeGridEditor'
import VideoFooterEditor from '../components/admin/VideoFooterEditor'
import FooterLinksEditor from '../components/admin/FooterLinksEditor'
import GraphicsPortfolioEditor from '../components/admin/GraphicsPortfolioEditor'
import NewsletterManager from '../components/admin/NewsletterManager'
import VariantEditor from '../components/admin/VariantEditor'
import OrdersManager from '../components/admin/OrdersManager'
import DiscountManager from '../components/admin/DiscountManager'
import ReviewsManager from '../components/admin/ReviewsManager'
import AnalyticsDashboard from '../components/admin/AnalyticsDashboard'
import ReturnsManager from '../components/admin/ReturnsManager'
import ShippingManager from '../components/admin/ShippingManager'
import TwoFactorSettings from '../components/admin/TwoFactorSettings'
import SitePasswordGateSettings from '../components/admin/SitePasswordGateSettings'
import AccessCodeManager from '../components/admin/AccessCodeManager'
import CreativeDepositsManager from '../components/admin/CreativeDepositsManager'
import SeoManager from '../components/admin/SeoManager'
import VintageTeesContentEditor from '../components/admin/VintageTeesContentEditor'
import { formatUsd } from '../utils/price'
import { VINTAGE_TEES_CATEGORY, VINTAGE_TEES_PATH } from '../utils/vintageTees'

const PRODUCT_CATEGORIES = [
  { value: 'ESSENTIALS', label: 'ESSENTIALS' },
  { value: 'TOPS', label: 'TOPS' },
  { value: 'BOTTOMS', label: 'BOTTOMS' },
  { value: 'OUTERWEAR', label: 'OUTERWEAR' },
  { value: 'ACCESSORIES', label: 'ACCESSORIES' },
  { value: VINTAGE_TEES_CATEGORY, label: 'VINTAGE TEES' },
]

const DEFAULT_PRODUCT_CATEGORY = 'ESSENTIALS'
type ProductMediaSlot = 'front' | 'hover' | 'back'

interface ProductFormState {
  name: string
  description: string
  price: number
  category: string
  stockQuantity: number
  images: string[]
  features: string[]
  frontImageId: string
  hoverVideoId: string
  backImageId: string
  videoAudioEnabled: boolean
  textEffect: string
  textEffectColor: string
  scrollAnimation: string
  hoverAnimation: string
  stripeLink: string
}

interface AdminDashboardProps {
  user: any
  token: string
  onLogout: () => void
  onBackToHome: () => void
  showDemoProducts: boolean
  onToggleDemoProducts: () => void
  canToggleDemoProducts: boolean
  onSitePasswordGateChange: (enabled: boolean) => void
}

export default function AdminDashboard({ user, token, onBackToHome, showDemoProducts, onToggleDemoProducts, canToggleDemoProducts, onSitePasswordGateChange }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'analytics' | 'products' | 'orders' | 'creative-deposits' | 'returns' | 'shipping' | 'discounts' | 'reviews' | 'content' | 'seo' | 'media' | 'settings' | 'newsletter'>('analytics')
  const [isGrowthNavOpen, setIsGrowthNavOpen] = useState(false)
  const [products, setProducts] = useState<any[]>([])
  const [content, setContent] = useState<any>({})
  const [loading, setLoading] = useState(false)
  const [editingProduct, setEditingProduct] = useState<any>(null)
  const [editingContent, setEditingContent] = useState<string | null>(null)
  const [showProductForm, setShowProductForm] = useState(false)
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null)
  const [productCategoryFilter, setProductCategoryFilter] = useState<'ALL' | string>('ALL')
  const [viewportHeight, setViewportHeight] = useState(() => (
    typeof window !== 'undefined' ? window.innerHeight : 1200
  ))

  // Product form state
  const [productForm, setProductForm] = useState<ProductFormState>({
    name: '',
    description: '',
    price: 0,
    category: DEFAULT_PRODUCT_CATEGORY,
    stockQuantity: 0,
    images: [],
    features: [''],
    frontImageId: '',
    hoverVideoId: '',
    backImageId: '',
    videoAudioEnabled: false,
    textEffect: 'none',
    textEffectColor: '#ffffff',
    scrollAnimation: 'fadeInUp',
    hoverAnimation: 'scale',
    stripeLink: '',
  })

  const [showMediaSelector, setShowMediaSelector] = useState<'front' | 'hover' | 'back' | null>(null)
  const [editingVariantsProduct, setEditingVariantsProduct] = useState<{ id: string; name: string } | null>(null)

  const API_URL = API_BASE

  useEffect(() => {
    if (typeof window === 'undefined') return

    const handleResize = () => setViewportHeight(window.innerHeight)

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    if (activeTab === 'products') {
      fetchProducts()
    } else if (activeTab === 'content') {
      fetchContent()
    }
  }, [activeTab])

  const fetchProducts = async () => {
    try {
      const response = await axios.get(`${API_URL}/products`)
      if (response.data.success) {
        setProducts(response.data.data)
      }
    } catch (error) {
      showNotification('error', 'Failed to fetch products')
    }
  }

  const fetchContent = async () => {
    try {
      const response = await axios.get(`${API_URL}/content`)
      if (response.data.success) {
        setContent(response.data.data)
      }
    } catch (error) {
      showNotification('error', 'Failed to fetch content')
    }
  }

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }

  const handleCreateProduct = async () => {
    setLoading(true)
    try {
      const payload = {
        ...productForm,
        features: [
          ...productForm.features.filter((f: string) => f && !f.startsWith('stripe:')),
          ...(productForm.stripeLink ? [`stripe:${productForm.stripeLink}`] : [])
        ]
      }
      const response = await axios.post(
        `${API_URL}/products`,
        payload,
        { withCredentials: true }
      )
      if (response.data.success) {
        showNotification('success', 'Product created successfully!')
        setShowProductForm(false)
        resetProductForm()
        fetchProducts()
      }
    } catch (error: any) {
      showNotification('error', error.response?.data?.error || 'Failed to create product')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateProduct = async () => {
    if (!editingProduct) return
    setLoading(true)
    try {
      const payload = {
        ...productForm,
        features: [
          ...productForm.features.filter((f: string) => f && !f.startsWith('stripe:')),
          ...(productForm.stripeLink ? [`stripe:${productForm.stripeLink}`] : [])
        ]
      }
      const response = await axios.put(
        `${API_URL}/products/${editingProduct.id}`,
        payload,
        { withCredentials: true }
      )
      if (response.data.success) {
        showNotification('success', 'Product updated successfully!')
        setEditingProduct(null)
        resetProductForm()
        fetchProducts()
      }
    } catch (error: any) {
      showNotification('error', error.response?.data?.error || 'Failed to update product')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Are you sure you want to delete this product...')) return
    setLoading(true)
    try {
      const response = await axios.delete(
        `${API_URL}/products/${id}`,
        { withCredentials: true }
      )
      if (response.data.success) {
        showNotification('success', 'Product deleted successfully!')
        fetchProducts()
      }
    } catch (error: any) {
      showNotification('error', error.response?.data?.error || 'Failed to delete product')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateContent = async (key: string, value: string) => {
    setLoading(true)
    try {
      const response = await axios.put(
        `${API_URL}/content/${key}`,
        { value, type: 'text' },
        { withCredentials: true }
      )
      if (response.data.success) {
        showNotification('success', 'Content updated successfully!')
        setEditingContent(null)
        fetchContent()
      }
    } catch (error: any) {
      showNotification('error', error.response?.data?.error || 'Failed to update content')
    } finally {
      setLoading(false)
    }
  }

  const resetProductForm = (category = DEFAULT_PRODUCT_CATEGORY) => {
    setProductForm({
      name: '',
      description: '',
      price: 0,
      category,
      stockQuantity: 0,
      images: [],
      features: [''],
      frontImageId: '',
      hoverVideoId: '',
      backImageId: '',
      videoAudioEnabled: false,
      textEffect: 'none',
      textEffectColor: '#ffffff',
      scrollAnimation: 'fadeInUp',
      hoverAnimation: 'scale',
      stripeLink: '',
    })
  }

  const startCreateProduct = (category = productCategoryFilter !== 'ALL' ? productCategoryFilter : DEFAULT_PRODUCT_CATEGORY) => {
    resetProductForm(category)
    setEditingProduct(null)
    setShowProductForm(true)
  }

  const openVintageProducts = () => {
    setActiveTab('products')
    setProductCategoryFilter(VINTAGE_TEES_CATEGORY)
    setEditingProduct(null)
    setShowProductForm(false)
  }

  const startEditProduct = (product: any) => {
    setEditingProduct(product)
    setProductForm({
      name: product.name,
      description: product.description,
      price: product.price,
      category: product.category,
      stockQuantity: product.stockQuantity,
      images: Array.isArray(product.rawImages) ? product.rawImages : (product.images || []),
      features: (product.features || []).filter((f: string) => typeof f === 'string' && !f.startsWith('stripe:')),
      frontImageId: product.frontImageId || '',
      hoverVideoId: product.hoverVideoId || '',
      backImageId: product.backImageId || '',
      videoAudioEnabled: product.videoAudioEnabled || false,
      textEffect: product.textEffect || 'none',
      textEffectColor: product.textEffectColor || '#ffffff',
      scrollAnimation: product.scrollAnimation || 'fadeInUp',
      hoverAnimation: product.hoverAnimation || 'scale',
      stripeLink: (product.features || []).find((f: string) => typeof f === 'string' && f.startsWith('stripe:'))?.replace('stripe:', '') || '',
    })
    setShowProductForm(true)
  }

  const removeImageUrl = (images: string[], mediaUrl?: string | null) => {
    if (!mediaUrl) return images
    return images.filter((image) => image !== mediaUrl)
  }

  const clearProductMedia = (slot: ProductMediaSlot) => {
    setProductForm((current) => {
      if (slot === 'front') {
        return {
          ...current,
          frontImageId: '',
          images: removeImageUrl(current.images, editingProduct?.frontImage),
        }
      }

      if (slot === 'hover') {
        return {
          ...current,
          hoverVideoId: '',
          videoAudioEnabled: false,
        }
      }

      return {
        ...current,
        backImageId: '',
        images: removeImageUrl(current.images, editingProduct?.backImage),
      }
    })
  }

  const editingProductHasVariants = Boolean(editingProduct?.hasVariants)
  const editingProductVariantCount = Number(editingProduct?.variantCount || 0)
  const visibleProducts = productCategoryFilter === 'ALL'
    ? products
    : products.filter((product) => product.category === productCategoryFilter)
  const vintageProductCount = products.filter((product) => product.category === VINTAGE_TEES_CATEGORY).length
  const productFilterTitle = productCategoryFilter === VINTAGE_TEES_CATEGORY ? 'Vintage Store Products' : 'Products'
  const isShortViewport = viewportHeight < 1040
  const isDenseSidebar = viewportHeight < 940
  const sidebarPaddingClass = isDenseSidebar ? 'p-3' : isShortViewport ? 'p-4' : 'p-6'
  const sidebarTitleClass = isDenseSidebar ? 'text-lg' : isShortViewport ? 'text-xl' : 'text-2xl'
  const sidebarSectionSpacingClass = isDenseSidebar ? 'mb-2' : isShortViewport ? 'mb-5' : 'mb-8'
  const sidebarItemPaddingClass = isDenseSidebar ? 'py-1' : isShortViewport ? 'py-2' : 'py-2.5'
  const sidebarNavGapClass = isDenseSidebar ? 'space-y-0.5' : 'space-y-2'
  const sidebarItemTextClass = isDenseSidebar ? 'text-sm leading-5' : ''
  const sidebarMetaTextClass = isDenseSidebar ? 'text-xs' : 'text-sm'
  const sidebarUserTextClass = isDenseSidebar ? 'text-sm' : ''
  const sidebarIconSize = isDenseSidebar ? 16 : 20
  const mainContentPaddingClass = isShortViewport ? 'p-5' : 'p-8'
  const isGrowthTabActive = activeTab === 'seo' || activeTab === 'discounts' || activeTab === 'reviews' || activeTab === 'newsletter'
  const shouldShowGrowthNav = isGrowthNavOpen || isGrowthTabActive
  const growthChildPaddingClass = isDenseSidebar ? 'py-1 pl-10 pr-3' : 'py-2 pl-11 pr-4'

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Notification Toast */}
      {notification && (
        <motion.div
          initial={{ opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -50 }}
          className={`fixed top-4 right-4 z-50 px-6 py-4 border ${notification.type === 'success'
            ? 'bg-green-500/10 border-green-500 text-green-500'
            : 'bg-red-500/10 border-red-500 text-red-500'
            }`}
        >
          {notification.message}
        </motion.div>
      )}

      {/* Sidebar */}
      <div className={`fixed left-0 top-0 bottom-0 flex w-64 flex-col overflow-hidden border-r border-zinc-800 bg-zinc-900 ${sidebarPaddingClass}`}>
        <div className={`${sidebarSectionSpacingClass} shrink-0`}>
          <h1 className={`${sidebarTitleClass} font-black`}>RESILIENT</h1>
          <div className="mt-1 flex items-center gap-2">
            <p className={`${sidebarMetaTextClass} text-gray-400`}>Admin Dashboard</p>
            <button
              type="button"
              onClick={onBackToHome}
              aria-label="Back to home"
              className="rounded p-1 text-gray-400 transition-colors hover:bg-zinc-800 hover:text-white"
            >
              <Home size={sidebarIconSize} />
            </button>
          </div>
        </div>

        <div className={`${sidebarSectionSpacingClass} shrink-0`}>
          <p className={`${sidebarMetaTextClass} text-gray-400 mb-1`}>Logged in as</p>
          <p className={`break-words font-medium ${sidebarUserTextClass}`}>{user.email}</p>
          <p className="text-xs text-gray-500 capitalize">{user.role}</p>
        </div>

        <nav className={`min-h-0 flex-1 ${sidebarNavGapClass} overflow-y-auto pr-1`}>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'analytics' ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <BarChart3 size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Analytics</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('products')
              setProductCategoryFilter('ALL')
            }}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'products' && productCategoryFilter !== VINTAGE_TEES_CATEGORY ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <Package size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Products</span>
          </button>
          <button
            onClick={openVintageProducts}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'products' && productCategoryFilter === VINTAGE_TEES_CATEGORY ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <ShoppingBag size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Vintage Store</span>
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'orders' ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <ShoppingBag size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Orders</span>
          </button>
          <button
            onClick={() => setActiveTab('creative-deposits')}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'creative-deposits' ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <FileText size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Creative Deposits</span>
          </button>
          <button
            onClick={() => setActiveTab('returns')}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'returns' ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <RotateCcw size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Returns</span>
          </button>
          <button
            onClick={() => setActiveTab('shipping')}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'shipping' ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <Truck size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Shipping</span>
          </button>
          <button
            onClick={() => setActiveTab('content')}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'content' ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <FileText size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Content</span>
          </button>
          <div>
            <button
              type="button"
              onClick={() => setIsGrowthNavOpen((isOpen) => !isOpen)}
              aria-expanded={shouldShowGrowthNav}
              className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${isGrowthTabActive ? 'bg-white text-black' : 'hover:bg-zinc-800'
                }`}
            >
              <Layers size={sidebarIconSize} />
              <span className={`flex-1 text-left font-medium ${sidebarItemTextClass}`}>Growth</span>
              <ChevronDown
                size={sidebarIconSize}
                className={`transition-transform ${shouldShowGrowthNav ? 'rotate-180' : ''}`}
              />
            </button>
            {shouldShowGrowthNav && (
              <div className={`${isDenseSidebar ? 'mt-0.5 space-y-0.5' : 'mt-1 space-y-1'}`}>
                <button
                  onClick={() => setActiveTab('seo')}
                  className={`w-full flex items-center gap-3 ${growthChildPaddingClass} transition-colors ${activeTab === 'seo' ? 'bg-white text-black' : 'text-gray-300 hover:bg-zinc-800 hover:text-white'
                    }`}
                >
                  <Search size={sidebarIconSize} />
                  <span className={`font-medium ${sidebarItemTextClass}`}>SEO</span>
                </button>
                <button
                  onClick={() => setActiveTab('discounts')}
                  className={`w-full flex items-center gap-3 ${growthChildPaddingClass} transition-colors ${activeTab === 'discounts' ? 'bg-white text-black' : 'text-gray-300 hover:bg-zinc-800 hover:text-white'
                    }`}
                >
                  <Percent size={sidebarIconSize} />
                  <span className={`font-medium ${sidebarItemTextClass}`}>Discounts</span>
                </button>
                <button
                  onClick={() => setActiveTab('reviews')}
                  className={`w-full flex items-center gap-3 ${growthChildPaddingClass} transition-colors ${activeTab === 'reviews' ? 'bg-white text-black' : 'text-gray-300 hover:bg-zinc-800 hover:text-white'
                    }`}
                >
                  <Star size={sidebarIconSize} />
                  <span className={`font-medium ${sidebarItemTextClass}`}>Reviews</span>
                </button>
                <button
                  onClick={() => setActiveTab('newsletter')}
                  className={`w-full flex items-center gap-3 ${growthChildPaddingClass} transition-colors ${activeTab === 'newsletter' ? 'bg-white text-black' : 'text-gray-300 hover:bg-zinc-800 hover:text-white'
                    }`}
                >
                  <Mail size={sidebarIconSize} />
                  <span className={`font-medium ${sidebarItemTextClass}`}>Newsletter</span>
                </button>
              </div>
            )}
          </div>
          <button
            onClick={() => setActiveTab('media')}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'media' ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <ImageIcon size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Media</span>
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center gap-3 px-4 ${sidebarItemPaddingClass} transition-colors ${activeTab === 'settings' ? 'bg-white text-black' : 'hover:bg-zinc-800'
              }`}
          >
            <Settings size={sidebarIconSize} />
            <span className={`font-medium ${sidebarItemTextClass}`}>Settings</span>
          </button>
        </nav>
      </div>

      {/* Main Content */}
      <div className={`ml-64 ${mainContentPaddingClass}`}>
        {/* Analytics Tab */}
        {activeTab === 'analytics' && (
          <AnalyticsDashboard token={token} />
        )}

        {/* Products Tab */}
        {activeTab === 'products' && (
          <div>
            <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h2 className="text-4xl font-black">{productFilterTitle}</h2>
                {productCategoryFilter === VINTAGE_TEES_CATEGORY ? (
                  <div className="mt-3 max-w-2xl text-sm leading-6 text-gray-400">
                    These products power the private vintage tee storefront. Create or edit products here, then manage sizes, colors, and stock with the variants button.
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-gray-400">
                    Manage the full catalog. Use the Vintage Store button for the private vintage tee release.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => startCreateProduct()}
                  className="flex items-center gap-2 bg-white px-6 py-3 font-bold text-black transition-colors hover:bg-gray-200"
                >
                  <Plus size={20} />
                  Add Product
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setProductCategoryFilter(VINTAGE_TEES_CATEGORY)
                    startCreateProduct(VINTAGE_TEES_CATEGORY)
                  }}
                  className="flex items-center gap-2 border border-[#ffbf1f] px-6 py-3 font-bold text-[#ffbf1f] transition-colors hover:bg-[#ffbf1f] hover:text-black"
                >
                  <Plus size={20} />
                  Add Vintage Tee
                </motion.button>
                <a
                  href={VINTAGE_TEES_PATH}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 border border-zinc-700 px-6 py-3 font-bold text-white transition-colors hover:border-white"
                >
                  View Vintage Page
                </a>
              </div>
            </div>

            <div className="mb-8 grid gap-4 border border-zinc-800 bg-zinc-900 p-4 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setProductCategoryFilter('ALL')}
                  className={`border px-4 py-2 text-xs font-bold uppercase tracking-widest transition-colors ${productCategoryFilter === 'ALL'
                    ? 'border-white bg-white text-black'
                    : 'border-zinc-700 text-zinc-300 hover:border-white'
                    }`}
                >
                  All <span className="ml-2 text-[10px] opacity-70">{products.length}</span>
                </button>
                {PRODUCT_CATEGORIES.map((category) => {
                  const count = products.filter((product) => product.category === category.value).length
                  const active = productCategoryFilter === category.value
                  return (
                    <button
                      key={category.value}
                      type="button"
                      onClick={() => setProductCategoryFilter(category.value)}
                      className={`border px-4 py-2 text-xs font-bold uppercase tracking-widest transition-colors ${active
                        ? 'border-white bg-white text-black'
                        : 'border-zinc-700 text-zinc-300 hover:border-white'
                        }`}
                    >
                      {category.label} <span className="ml-2 text-[10px] opacity-70">{count}</span>
                    </button>
                  )
                })}
              </div>
              <div className="text-xs font-bold uppercase tracking-widest text-gray-500">
                Vintage live items: <span className="text-[#ffbf1f]">{vintageProductCount}</span>
              </div>
            </div>

            {showProductForm && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-zinc-900 p-6 border border-zinc-800 mb-8"
              >
                <h3 className="text-2xl font-bold mb-6">
                  {editingProduct ? 'Edit Product' : 'New Product'}
                </h3>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Product Name</label>
                    <input
                      type="text"
                      value={productForm.name}
                      onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                      className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                      placeholder="Essential Tee"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Category</label>
                    <select
                      value={productForm.category}
                      onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                      className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                    >
                      {PRODUCT_CATEGORIES.map((category) => (
                        <option key={category.value} value={category.value}>{category.label}</option>
                      ))}
                    </select>
                    {productForm.category === VINTAGE_TEES_CATEGORY && (
                      <p className="mt-2 text-xs text-[#ffbf1f]">
                        This product will appear in the private vintage tee storefront.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Price ($)</label>
                    <input
                      type="number"
                      value={productForm.price}
                      onChange={(e) => setProductForm({ ...productForm, price: parseFloat(e.target.value) })}
                      className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                      placeholder="45.00"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Stock Quantity</label>
                    <input
                      type="number"
                      value={productForm.stockQuantity}
                      onChange={(e) => setProductForm({ ...productForm, stockQuantity: parseInt(e.target.value) })}
                      className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                      placeholder="100"
                    />
                    {editingProductHasVariants && (
                      <p className="text-xs text-gray-500 mt-2">
                        This product has {editingProductVariantCount} variant{editingProductVariantCount === 1 ? '' : 's'}.
                        Saving a stock value here will distribute that total across the variants.
                      </p>
                    )}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium mb-2">Description</label>
                    <textarea
                      value={productForm.description}
                      onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                      className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white h-24"
                      placeholder="Premium cotton essential tee..."
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium mb-2">Features (comma-separated)</label>
                    <input
                      type="text"
                      value={productForm.features.join(', ')}
                      onChange={(e) => setProductForm({ ...productForm, features: e.target.value.split(',').map(f => f.trim()) })}
                      className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                      placeholder="100% Premium Cotton, Oversized Fit, Reinforced Stitching"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium mb-2">Stripe Checkout Link</label>
                    <input
                      type="url"
                      value={productForm.stripeLink}
                      onChange={(e) => setProductForm({ ...productForm, stripeLink: e.target.value })}
                      className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                      placeholder="https://buy.stripe.com/..."
                    />
                    <p className="text-xs text-gray-500 mt-1">Paste a Stripe Payment Link. Checkout is hosted by Stripe.</p>
                  </div>

                  {/* Media Selection Section */}
                  <div className="col-span-2 border-t border-zinc-800 pt-6 mt-6">
                    <h3 className="text-lg font-bold mb-4">Product Media (Hover Effects)</h3>
                    <div className="grid grid-cols-3 gap-4">
                      {/* Front Image */}
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <label className="block text-sm font-medium">Front Image</label>
                          {productForm.frontImageId && (
                            <button
                              type="button"
                              aria-label="Remove front image"
                              onClick={() => clearProductMedia('front')}
                              className="text-xs font-bold uppercase tracking-wide text-red-400 transition-colors hover:text-red-300"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowMediaSelector('front')}
                          className="w-full aspect-square border-2 border-dashed border-zinc-700 hover:border-white transition-colors flex items-center justify-center"
                        >
                          {productForm.frontImageId ? (
                            <span className="text-green-500 text-sm">Selected - click to replace</span>
                          ) : (
                            <span className="text-gray-400 text-sm">Select Image</span>
                          )}
                        </button>
                      </div>

                      {/* Hover Video */}
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <label className="block text-sm font-medium">Hover Video</label>
                          {productForm.hoverVideoId && (
                            <button
                              type="button"
                              aria-label="Remove hover video"
                              onClick={() => clearProductMedia('hover')}
                              className="text-xs font-bold uppercase tracking-wide text-red-400 transition-colors hover:text-red-300"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowMediaSelector('hover')}
                          className="w-full aspect-square border-2 border-dashed border-zinc-700 hover:border-white transition-colors flex items-center justify-center"
                        >
                          {productForm.hoverVideoId ? (
                            <span className="text-green-500 text-sm">Selected - click to replace</span>
                          ) : (
                            <span className="text-gray-400 text-sm">Select Video</span>
                          )}
                        </button>
                        {productForm.hoverVideoId && (
                          <label className="flex items-center gap-2 mt-2 text-sm">
                            <input
                              type="checkbox"
                              checked={productForm.videoAudioEnabled}
                              onChange={(e) => setProductForm({ ...productForm, videoAudioEnabled: e.target.checked })}
                              className="w-4 h-4"
                            />
                            Enable Audio
                          </label>
                        )}
                      </div>

                      {/* Back Image */}
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <label className="block text-sm font-medium">Back Image</label>
                          {productForm.backImageId && (
                            <button
                              type="button"
                              aria-label="Remove back image"
                              onClick={() => clearProductMedia('back')}
                              className="text-xs font-bold uppercase tracking-wide text-red-400 transition-colors hover:text-red-300"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowMediaSelector('back')}
                          className="w-full aspect-square border-2 border-dashed border-zinc-700 hover:border-white transition-colors flex items-center justify-center"
                        >
                          {productForm.backImageId ? (
                            <span className="text-green-500 text-sm">Selected - click to replace</span>
                          ) : (
                            <span className="text-gray-400 text-sm">Select Image</span>
                          )}
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 mt-3">
                      Hover effect: Front Image {'->'} Hover Video (plays on hover) {'->'} Back Image (shows on mouse leave) {'->'} Front Image (after 2s)
                    </p>
                  </div>

                  {/* Text Effects Section */}
                  <div className="col-span-2 border-t border-zinc-800 pt-6 mt-6">
                    <h3 className="text-lg font-bold mb-4">Text Effects</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium mb-2">Text Effect</label>
                        <select
                          value={productForm.textEffect}
                          onChange={(e) => setProductForm({ ...productForm, textEffect: e.target.value })}
                          className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                        >
                          <option value="none">None</option>
                          <option value="fire">Fire</option>
                          <option value="ice">Ice</option>
                          <option value="lightning">Lightning</option>
                          <option value="glow">Glow</option>
                          <option value="neon">Neon</option>
                          <option value="glitch">Glitch</option>
                          <option value="gradient">Gradient</option>
                          <option value="3d">3D</option>
                          <option value="wave">Wave</option>
                          <option value="sparkle">Sparkle</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Effect Color</label>
                        <input
                          type="color"
                          value={productForm.textEffectColor}
                          onChange={(e) => setProductForm({ ...productForm, textEffectColor: e.target.value })}
                          className="w-full h-10 bg-black border border-zinc-800 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Media Selector Modals */}
                <MediaSelector
                  token={token}
                  isOpen={showMediaSelector === 'front'}
                  onClose={() => setShowMediaSelector(null)}
                  onSelect={(media) => setProductForm((current) => ({ ...current, frontImageId: media.id }))}
                  type="image"
                  title="Select Front Image"
                />
                <MediaSelector
                  token={token}
                  isOpen={showMediaSelector === 'hover'}
                  onClose={() => setShowMediaSelector(null)}
                  onSelect={(media) => setProductForm((current) => ({ ...current, hoverVideoId: media.id }))}
                  type="video"
                  title="Select Hover Video"
                />
                <MediaSelector
                  token={token}
                  isOpen={showMediaSelector === 'back'}
                  onClose={() => setShowMediaSelector(null)}
                  onSelect={(media) => setProductForm((current) => ({ ...current, backImageId: media.id }))}
                  type="image"
                  title="Select Back Image"
                />

                <div className="flex gap-4 mt-6">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={editingProduct ? handleUpdateProduct : handleCreateProduct}
                    disabled={loading}
                    className="bg-white text-black px-6 py-3 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50"
                  >
                    {loading ? 'Saving...' : editingProduct ? 'Update Product' : 'Create Product'}
                  </motion.button>
                  <button
                    onClick={() => {
                      setShowProductForm(false)
                      setEditingProduct(null)
                      resetProductForm()
                    }}
                    className="px-6 py-3 border border-zinc-800 hover:bg-zinc-800 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            )}

            <div className="grid grid-cols-1 gap-4">
              {visibleProducts.map((product) => (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="bg-zinc-900 p-6 border border-zinc-800 flex items-center gap-6"
                >
                  {(product.frontImage || product.images?.[0]) ? (
                    <img
                      src={product.frontImage || product.images[0]}
                      alt={product.name}
                      className="w-24 h-24 object-cover bg-zinc-800"
                    />
                  ) : (
                    <div className="w-24 h-24 bg-zinc-800 flex items-center justify-center">
                      <span className="text-gray-500 text-xs">No Image</span>
                    </div>
                  )}
                  <div className="flex-1">
                    <h3 className="text-xl font-bold">{product.name}</h3>
                    <p className="mt-1 text-sm text-gray-400">
                      {product.category === VINTAGE_TEES_CATEGORY ? 'VINTAGE TEES' : product.category}
                    </p>
                    <p className="text-lg mt-2">{formatUsd(product.price)}</p>
                    <p className="text-sm text-gray-500">
                      {product.hasVariants
                        ? `Derived Stock: ${product.stockQuantity} across ${product.variantCount || 0} variants`
                        : `Stock: ${product.stockQuantity}`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setEditingVariantsProduct({ id: product.id, name: product.name })}
                      aria-label={`Manage variants for ${product.name}`}
                      className="p-3 hover:bg-zinc-800 transition-colors"
                      title="Manage Variants, SKUs & Stock"
                    >
                      <Layers size={20} />
                    </button>
                    <button
                      onClick={() => startEditProduct(product)}
                      aria-label={`Edit ${product.name}`}
                      className="p-3 hover:bg-zinc-800 transition-colors"
                    >
                      <Edit2 size={20} />
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(product.id)}
                      aria-label={`Delete ${product.name}`}
                      className="p-3 hover:bg-red-500/10 text-red-500 transition-colors"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </motion.div>
              ))}

              {visibleProducts.length === 0 && (
                <div className="text-center py-12 text-gray-400">
                  <Package size={48} className="mx-auto mb-4 opacity-50" />
                  <p>
                    {productCategoryFilter === VINTAGE_TEES_CATEGORY
                      ? 'No vintage tee products yet. Use Add Vintage Tee to create the storefront items.'
                      : 'No products in this view yet. Create your first product.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === 'orders' && (
          <OrdersManager token={token} />
        )}

        {activeTab === 'creative-deposits' && (
          <CreativeDepositsManager token={token} />
        )}

        {/* Content Tab */}
        {activeTab === 'content' && (
          <div>
            <HeroContentEditor
              token={token}
              onSave={() => showNotification('success', 'Hero content updated successfully!')}
            />

            <div className="mt-12">
              <HomeGridEditor token={token} />
            </div>

            <div className="mt-12">
              <VideoFooterEditor token={token} />
            </div>

            <div className="mt-12">
              <VintageTeesContentEditor
                token={token}
                onSave={() => showNotification('success', 'Vintage tees page updated successfully!')}
              />
            </div>

            <div className="mt-12">
              <FooterLinksEditor token={token} />
            </div>

            <div className="mt-12">
              <GraphicsPortfolioEditor token={token} />
            </div>

            <div className="mt-12">
              <h2 className="text-4xl font-black mb-8">Other Site Content</h2>

              <div className="space-y-4">
                {Object.entries(content).map(([key, data]: [string, any]) => (
                  <motion.div
                    key={key}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-zinc-900 p-6 border border-zinc-800"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="font-bold text-lg">{key.replace(/_/g, ' ').toUpperCase()}</h3>
                        <p className="text-sm text-gray-400">Type: {data.type}</p>
                      </div>
                      {editingContent !== key && (
                        <button
                          onClick={() => setEditingContent(key)}
                          className="p-2 hover:bg-zinc-800 transition-colors"
                        >
                          <Edit2 size={18} />
                        </button>
                      )}
                    </div>

                    {editingContent === key ? (
                      <div>
                        <textarea
                          defaultValue={data.value}
                          id={`content-${key}`}
                          className="w-full bg-black border border-zinc-800 px-4 py-3 focus:outline-none focus:border-white h-32 mb-4"
                        />
                        <div className="flex gap-2">
                          <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => {
                              const textarea = document.getElementById(`content-${key}`) as HTMLTextAreaElement
                              handleUpdateContent(key, textarea.value)
                            }}
                            disabled={loading}
                            className="flex items-center gap-2 bg-white text-black px-4 py-2 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50"
                          >
                            <Save size={16} />
                            Save
                          </motion.button>
                          <button
                            onClick={() => setEditingContent(null)}
                            className="px-4 py-2 border border-zinc-800 hover:bg-zinc-800 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-gray-300">{data.value}</p>
                    )}
                  </motion.div>
                ))}

                {Object.keys(content).length === 0 && (
                  <div className="text-center py-12 text-gray-400">
                    <FileText size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No content found.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Media Tab */}
        {activeTab === 'media' && (
          <div>
            <h2 className="text-4xl font-black mb-8">Media Library</h2>

            {/* Upload Section */}
            <div className="mb-8">
              <h3 className="text-2xl font-bold mb-4">Upload New Media</h3>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <h4 className="text-lg font-medium mb-3">Upload Image</h4>
                  <MediaUploadZone
                    token={token}
                    type="image"
                    onUploadSuccess={(media) => {
                      showNotification('success', `Image uploaded: ${media.originalName}`)
                      // Refresh media library
                      setActiveTab('media')
                    }}
                  />
                </div>
                <div>
                  <h4 className="text-lg font-medium mb-3">Upload Video</h4>
                  <MediaUploadZone
                    token={token}
                    type="video"
                    onUploadSuccess={(media) => {
                      showNotification('success', `Video uploaded: ${media.originalName}`)
                      // Refresh media library
                      setActiveTab('media')
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Media Library */}
            <MediaLibrary token={token} />
          </div>
        )}

        {/* Newsletter Tab */}
        {activeTab === 'newsletter' && (
          <NewsletterManager token={token} />
        )}

        {/* SEO Tab */}
        {activeTab === 'seo' && (
          <SeoManager token={token} />
        )}

        {/* Discounts Tab */}
        {activeTab === 'discounts' && (
          <DiscountManager token={token} />
        )}

        {/* Reviews Tab */}
        {activeTab === 'reviews' && (
          <ReviewsManager token={token} />
        )}

        {/* Returns Tab */}
        {activeTab === 'returns' && (
          <ReturnsManager token={token} />
        )}

        {/* Shipping Tab */}
        {activeTab === 'shipping' && (
          <ShippingManager token={token} />
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div>
            <h2 className="text-4xl font-black mb-8">Settings</h2>

            {/* Demo Products Toggle */}
            <div className="bg-zinc-900 p-6 border border-zinc-800 mb-6">
              <h3 className="text-2xl font-bold mb-4">Display Settings</h3>
              <div className="flex items-center justify-between gap-6">
                <div>
                  <h4 className="text-lg font-medium mb-2">Show Demo Products</h4>
                  <p className="text-sm text-gray-400">
                    Demo products are locked to local preview only so production always shows real inventory.
                  </p>
                </div>
                <button
                  onClick={onToggleDemoProducts}
                  disabled={!canToggleDemoProducts}
                  className={`
                    relative w-16 h-8 rounded-full transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-50
                    ${showDemoProducts ? 'bg-green-500' : 'bg-zinc-700'}
                  `}
                >
                  <motion.div
                    className="absolute top-1 left-1 w-6 h-6 bg-white rounded-full"
                    animate={{ x: showDemoProducts ? 32 : 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                </button>
              </div>
              <div className="mt-4 p-4 bg-black border border-zinc-800">
                <p className="text-sm text-gray-400">
                  <strong>Status:</strong>{' '}
                  {canToggleDemoProducts ? (
                    <>
                      Demo products are currently{' '}
                      <span className={showDemoProducts ? 'text-green-500' : 'text-red-500'}>
                        {showDemoProducts ? 'VISIBLE' : 'HIDDEN'}
                      </span>
                      {' '}in this local preview.
                    </>
                  ) : (
                    <>Production and hosted previews always hide demo products.</>
                  )}
                </p>
                <p className="text-sm text-gray-400 mt-2">
                  {canToggleDemoProducts
                    ? (showDemoProducts
                      ? 'Preview mode is showing the 9 demo products alongside your real products.'
                      : 'Preview mode is showing only your real products from the database.')
                    : 'Use your database products, variants, and media to stage launch content instead of a client-side toggle.'}
                </p>
              </div>
            </div>

            {/* Security Settings */}
            <div className="bg-zinc-900 p-6 border border-zinc-800">
              <h3 className="text-2xl font-bold mb-6">Security Settings</h3>
              <SitePasswordGateSettings token={token} onChange={onSitePasswordGateChange} />
              <div className="my-6 border-t border-zinc-800" />
              <TwoFactorSettings token={token} userRole={user?.role || 'customer'} />
            </div>

            <div className="bg-zinc-900 p-6 border border-zinc-800 mt-6">
              <AccessCodeManager token={token} />
            </div>
          </div>
        )}
      </div>

      {/* Variant Editor Modal */}
      {editingVariantsProduct && (
        <VariantEditor
          token={token}
          productId={editingVariantsProduct.id}
          productName={editingVariantsProduct.name}
          onClose={() => setEditingVariantsProduct(null)}
        />
      )}
    </div>
  )
}
