import { useState, useEffect, Suspense, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Routes, Route, useNavigate, useLocation, useParams } from 'react-router-dom'
import axios from 'axios'
import { API_BASE, IS_LOCAL_PREVIEW } from './config'
import { SITE_PASSWORD_LOCAL_PREVIEW_ENABLED, SITE_PASSWORDS } from './siteConfig'
import { getCached, setCache, CACHE_KEYS, clearCache } from './utils/apiCache'
import { clearPasswordGateSession, fetchPasswordGateEnabled, hasValidPasswordGateSession } from './utils/sitePasswordGate'
import React from 'react'
import ContactModal from './components/ContactModal'
import PasswordGate from './components/PasswordGate'
import PromoDiscountBanner from './components/PromoDiscountBanner'
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard'))
const AdminLogin = React.lazy(() => import('./pages/AdminLogin'))
const ResetPasswordPage = React.lazy(() => import('./pages/ResetPasswordPage'))
const PrivacyPolicyPage = React.lazy(() => import('./pages/PrivacyPolicyPage'))
const TermsPage = React.lazy(() => import('./pages/TermsPage'))
const FaqPage = React.lazy(() => import('./pages/FaqPage'))
const ShippingInfoPage = React.lazy(() => import('./pages/ShippingInfoPage'))
const ReturnsInfoPage = React.lazy(() => import('./pages/ReturnsInfoPage'))
const VintageTeesPage = React.lazy(() => import('./pages/VintageTeesPage'))
import LoginModal from './components/auth/LoginModal'
import RegisterModal from './components/auth/RegisterModal'
import ForgotPasswordModal from './components/auth/ForgotPasswordModal'
import ProductCard from './components/ProductCard'
import HeroBackground from './components/HeroBackground'
import HomeGrid from './components/HomeGrid'
import CheckoutResult from './components/CheckoutResult'
import ProductPage from './pages/ProductPage'
import WishlistPage from './pages/WishlistPage'
import NotFoundPage from './pages/NotFoundPage'
import NewsletterSignup from './components/NewsletterSignup'
import CookieConsent from './components/CookieConsent'
import { trackEvent, trackSearch, initSessionTracking, stopSessionTracking } from './utils/analytics'
import { COOKIE_CONSENT_KEY } from './lib/http'
import { applySeo, buildPageSeo, DEFAULT_SEO_SETTINGS, getProductImageAlt, loadSeoSettings, type SeoPageKey, type SeoSettings } from './utils/seo'
import {
  hasValidVintageTeesAccess,
  isVintageTeesProduct,
  VINTAGE_TEES_ACCESS_EVENT,
  VINTAGE_TEES_PATH,
} from './utils/vintageTees'

const API_URL = API_BASE

type ShippingQuoteRate = {
  id: string
  displayName: string
  priceCents: number
  minDays?: number | null
  maxDays?: number | null
  countryCodes?: string
}

type ShippingCountryOption = {
  code: string
  label: string
}

type CheckoutPayloadItem = {
  id: string
  variantId?: string
  name: string
  price: number
  quantity: number
  image?: string
  size?: string
  color?: string
}

type AppliedDiscount = {
  code: string
  type: string
  amount: number
  appliesTo: 'order' | 'shipping'
  discountAmount: number
  shippingDiscountAmount?: number
  description: string
  eligibleQuantity?: number
  discountedQuantity?: number
  requiredQuantity?: number
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const FALLBACK_COUNTRY_CODES = ['US', 'CA', 'GB', 'AU', 'DE', 'FR', 'NL', 'SE', 'NO', 'DK']
const SESSION_HINT_KEY = 'rslnt_session_hint'
const DEMO_PRODUCTS_STORAGE_KEY = 'showDemoProducts'
const isAdminPath = (path: string) => path.startsWith('/admin') || path.startsWith('/analytics')

function formatCountryLabel(code: string) {
  try {
    const displayNames = new Intl.DisplayNames(['en'], { type: 'region' })
    return displayNames.of(code) || code
  } catch {
    return code
  }
}

function buildShippingCountryOptions(rates: Array<{ countryCodes?: string }>) {
  const codes = new Set<string>()
  let includesGlobalRate = false

  for (const rate of rates) {
    const raw = rate.countryCodes || ''
    if (!raw) continue

    if (raw.trim() === '*') {
      includesGlobalRate = true
      continue
    }

    raw.split(',').forEach((code) => {
      const normalized = code.trim().toUpperCase()
      if (normalized) {
        codes.add(normalized)
      }
    })
  }

  if (includesGlobalRate) {
    FALLBACK_COUNTRY_CODES.forEach((code) => codes.add(code))
  }

  return Array.from(codes)
    .sort((left, right) => left.localeCompare(right))
    .map((code) => ({ code, label: formatCountryLabel(code) }))
}

function buildGroupedCartItems(cart: any[]): CheckoutPayloadItem[] {
  const itemMap = new Map<string, CheckoutPayloadItem>()

  for (const item of cart) {
    const key = item.variantId ? `${item.id}-${item.variantId}` : item.id
    const existing = itemMap.get(key)
    if (existing) {
      existing.quantity += 1
      continue
    }

    itemMap.set(key, {
      id: item.id,
      variantId: item.variantId,
      name: item.name,
      price: Number(item.price),
      quantity: 1,
      image: (item.images && item.images[0]) || item.frontImage || undefined,
      size: item.selectedSize,
      color: item.selectedColor,
    })
  }

  return Array.from(itemMap.values())
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const [sitePasswordGateEnabled, setSitePasswordGateEnabled] = useState<boolean | null>(null)
  const [hasPasswordGateAccess, setHasPasswordGateAccess] = useState(false)
  const [hasVintageTeesAccess, setHasVintageTeesAccess] = useState(() => hasValidVintageTeesAccess())

  // Initialize session tracking on app mount
  useEffect(() => {
    initSessionTracking()
    const handleConsentChange = () => {
      let hasConsent = false
      try {
        hasConsent = localStorage.getItem(COOKIE_CONSENT_KEY) === 'accepted'
      } catch {
        hasConsent = false
      }

      if (hasConsent) {
        initSessionTracking()
        trackEvent('page_view', {
          pagePath: window.location.pathname + window.location.search,
        })
      } else {
        stopSessionTracking()
      }
    }

    window.addEventListener('rslnt-cookie-consent-changed', handleConsentChange)
    return () => window.removeEventListener('rslnt-cookie-consent-changed', handleConsentChange)
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadSitePasswordGate = async () => {
      const state = await fetchPasswordGateEnabled()
      if (!isMounted) return

      setSitePasswordGateEnabled(state.enabled)
      if (!state.enabled) {
        clearPasswordGateSession()
        setHasPasswordGateAccess(true)
        return
      }

      if (IS_LOCAL_PREVIEW && SITE_PASSWORD_LOCAL_PREVIEW_ENABLED && SITE_PASSWORDS.length === 0) {
        setHasPasswordGateAccess(false)
        return
      }

      setHasPasswordGateAccess(hasValidPasswordGateSession())
    }

    void loadSitePasswordGate()

    return () => {
      isMounted = false
    }
  }, [])

  const handleSitePasswordGateChange = useCallback((enabled: boolean) => {
    setSitePasswordGateEnabled(enabled)
    clearPasswordGateSession()
    setHasPasswordGateAccess(!enabled)
  }, [])

  useEffect(() => {
    const syncVintageAccess = () => setHasVintageTeesAccess(hasValidVintageTeesAccess())

    syncVintageAccess()
    window.addEventListener(VINTAGE_TEES_ACCESS_EVENT, syncVintageAccess)
    window.addEventListener('storage', syncVintageAccess)

    return () => {
      window.removeEventListener(VINTAGE_TEES_ACCESS_EVENT, syncVintageAccess)
      window.removeEventListener('storage', syncVintageAccess)
    }
  }, [])

  // Track page views
  useEffect(() => {
    trackEvent('page_view', {
      pagePath: location.pathname + location.search
    })
  }, [location])

  const [_showIntro, _setShowIntro] = useState(false)
  // Derive currentView from URL path
  const [currentView, setCurrentView] = useState(() => {
    const path = window.location.pathname
    if (path.startsWith('/collection') || path.startsWith('/products')) return 'products'
    if (path.startsWith(VINTAGE_TEES_PATH)) return 'vintage-tees'
    if (isAdminPath(path)) return 'admin'
    if (path.startsWith('/wishlist')) return 'wishlist'
    if (path.startsWith('/account')) return 'account'
    if (path.startsWith('/about')) return 'about'
    if (path.startsWith('/faq')) return 'faq'
    if (path.startsWith('/shipping')) return 'shipping'
    if (path.startsWith('/returns')) return 'returns'
    if (path.startsWith('/product/')) return 'product-detail'
    if (path.startsWith('/reset-password')) return 'reset-password'
    if (path.startsWith('/privacy')) return 'privacy'
    if (path.startsWith('/terms')) return 'terms'
    if (path === '/' || path === '') return 'home'
    // Unknown path = 404
    return 'notfound'
  })
  const [seoSettings, setSeoSettings] = useState<SeoSettings>(DEFAULT_SEO_SETTINGS)

  useEffect(() => {
    if (currentView === 'product-detail') return

    if (currentView === 'vintage-tees') {
      applySeo({
        title: 'Vintage Tees - RESILIENT',
        description: 'A private RESILIENT vintage tee release with race-inspired graphics, worn cotton texture, and limited drop energy.',
        path: VINTAGE_TEES_PATH,
        noIndex: true,
      })
      return
    }

    const pageKeyByView: Record<string, SeoPageKey | 'notfound'> = {
      home: 'home',
      products: 'collection',
      about: 'about',
      faq: 'faq',
      shipping: 'shipping',
      returns: 'returns',
      wishlist: 'home',
      privacy: 'privacy',
      terms: 'terms',
      notfound: 'notfound',
    }

    let cancelled = false
    void loadSeoSettings(API_BASE).then((settings) => {
      if (cancelled) return
      setSeoSettings(settings)
      const pageKey = pageKeyByView[currentView] || 'home'
      if (pageKey === 'notfound') {
        applySeo({
          title: 'Page Not Found - RESILIENT',
          description: 'The requested RESILIENT page could not be found.',
          path: location.pathname,
          noIndex: true,
        })
        return
      }
      applySeo(buildPageSeo(settings, pageKey, location.pathname))
    })

    return () => {
      cancelled = true
    }
  }, [currentView, location.pathname])

  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  // Derive selectedCategory from URL
  const [selectedCategory, setSelectedCategory] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('category') || 'ALL'
  })
  const [cart, setCart] = useState<any[]>([])
  const [showCart, setShowCart] = useState(false)
  const [orderHistory, setOrderHistory] = useState<any[]>([])

  // Unified auth state
  const [user, setUser] = useState<any>(null)
  const [token, setToken] = useState<string | null>(null)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [showRegisterModal, setShowRegisterModal] = useState(false)
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false)
  const [isAdminView, setIsAdminView] = useState(false)

  // Checkout result state
  const [checkoutResult, setCheckoutResult] = useState<{ type: 'success' | 'cancelled' | 'error'; sessionId?: string } | null>(null)

  // Demo products are intentionally local-preview-only so production can never expose them by accident.
  const [showDemoProducts, setShowDemoProducts] = useState(() => {
    if (!IS_LOCAL_PREVIEW) return false
    const saved = localStorage.getItem(DEMO_PRODUCTS_STORAGE_KEY)
    return saved !== null ? JSON.parse(saved) : false
  })

  // API products
  const [apiProducts, setApiProducts] = useState<any[]>([])
  const [productsLoaded, setProductsLoaded] = useState(false)

  // Hero content from API
  const [heroContent, setHeroContent] = useState<any>(null)
  const [heroTextVisibility, setHeroTextVisibility] = useState({
    showTitle: true,
    showSubtitle: true,
    showDescription: true,
  })
  const [heroLogoScale, setHeroLogoScale] = useState<number>(1)
  const [homeGridEnabled, _setHomeGridEnabled] = useState(true)
  const [footerLinks, setFooterLinks] = useState<any>(null)
  const [showContactModal, setShowContactModal] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'price-low' | 'price-high'>('newest')
  const [appliedDiscount, setAppliedDiscount] = useState<AppliedDiscount | null>(null)
  const [promoCodeInput, setPromoCodeInput] = useState('')
  const [promoError, setPromoError] = useState('')
  const [shippingCountry, setShippingCountry] = useState('US')
  const [shippingCountryOptions, setShippingCountryOptions] = useState<ShippingCountryOption[]>([])
  const [shippingRates, setShippingRates] = useState<ShippingQuoteRate[]>([])
  const [selectedShippingRateId, setSelectedShippingRateId] = useState('')
  const [shippingLoading, setShippingLoading] = useState(false)
  const [shippingError, setShippingError] = useState('')
  const [guestCheckoutEmail, setGuestCheckoutEmail] = useState('')

  const getAuthRequestConfig = () => ({ withCredentials: true })

  const mergeCartWithLiveProducts = useCallback((items: any[], liveProducts: any[]) => {
    if (items.length === 0 || liveProducts.length === 0) {
      return items
    }

    const liveProductMap = new Map(liveProducts.map((product) => [product.id, product]))

    return items.map((item) => {
      const liveProduct = liveProductMap.get(item.id)
      if (!liveProduct) {
        return item
      }

      return {
        ...item,
        name: liveProduct.name ?? item.name,
        price: Number(liveProduct.price ?? item.price),
        images: liveProduct.images ?? item.images,
        frontImage: liveProduct.frontImage ?? item.frontImage,
        backImage: liveProduct.backImage ?? item.backImage,
        hoverVideo: liveProduct.hoverVideo ?? item.hoverVideo,
      }
    })
  }, [])

  // Brand content
  const brandName = 'RESILIENT'
  const _tagline = 'RSLNT'

  // Categories
  const categories = ['ALL', 'ESSENTIALS', 'TOPS', 'BOTTOMS', 'OUTERWEAR', 'ACCESSORIES']

  // Hardcoded products (will be replaced with API in Phase 2)
  const products = [
    {
      id: 1,
      name: 'ESSENTIAL TEE',
      price: 45,
      category: 'ESSENTIALS',
      images: ['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800'],
      description: 'Premium cotton essential tee with minimalist design',
      features: ['100% Premium Cotton', 'Oversized Fit', 'Reinforced Stitching', 'Heavyweight 220gsm']
    },
    {
      id: 2,
      name: 'CARGO PANTS',
      price: 120,
      category: 'BOTTOMS',
      images: ['https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=800'],
      description: 'Tactical cargo pants with utility pockets',
      features: ['Durable Ripstop Fabric', 'Multiple Pockets', 'Adjustable Waist', 'Water Resistant']
    },
    {
      id: 3,
      name: 'OVERSIZED HOODIE',
      price: 95,
      category: 'TOPS',
      images: ['https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800'],
      description: 'Heavyweight oversized hoodie for ultimate comfort',
      features: ['Heavy 400gsm Cotton', 'Oversized Fit', 'Premium Hood', 'Kangaroo Pocket']
    },
    {
      id: 4,
      name: 'UTILITY VEST',
      price: 85,
      category: 'OUTERWEAR',
      images: ['https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800'],
      description: 'Multi-pocket utility vest for layering',
      features: ['Nylon Shell', 'Multiple Pockets', 'Adjustable Straps', 'Lightweight']
    },
    {
      id: 5,
      name: 'TRACK PANTS',
      price: 75,
      category: 'BOTTOMS',
      images: ['https://images.unsplash.com/photo-1506629082955-511b1aa562c8?w=800'],
      description: 'Relaxed fit track pants with tapered leg',
      features: ['Soft Cotton Blend', 'Elastic Waist', 'Side Pockets', 'Tapered Fit']
    },
    {
      id: 6,
      name: 'LOGO CAP',
      price: 35,
      category: 'ACCESSORIES',
      images: ['https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=800'],
      description: 'Embroidered logo cap with adjustable strap',
      features: ['Cotton Twill', 'Embroidered Logo', 'Adjustable Strap', 'Curved Brim']
    },
    {
      id: 7,
      name: 'BOMBER JACKET',
      price: 180,
      category: 'OUTERWEAR',
      images: ['https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800'],
      description: 'Classic bomber jacket with modern details',
      features: ['Nylon Shell', 'Ribbed Cuffs', 'Zip Closure', 'Interior Pockets']
    },
    {
      id: 8,
      name: 'GRAPHIC TEE',
      price: 55,
      category: 'ESSENTIALS',
      images: ['https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800'],
      description: 'Statement graphic tee with bold print',
      features: ['Premium Cotton', 'Screen Printed', 'Regular Fit', 'Soft Hand Feel']
    },
    {
      id: 9,
      name: 'CROSSBODY BAG',
      price: 65,
      category: 'ACCESSORIES',
      images: ['https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=800'],
      description: 'Compact crossbody bag for essentials',
      features: ['Nylon Material', 'Adjustable Strap', 'Multiple Compartments', 'Water Resistant']
    }
  ]

  const apiProductsWithSeo = apiProducts.map((product) => ({
    ...product,
    imageAlt: product.imageAlt || getProductImageAlt(seoSettings, product),
  }))
  const vintageTeesProducts = apiProductsWithSeo.filter(isVintageTeesProduct)
  const publicApiProductsWithSeo = apiProductsWithSeo.filter((product) => !isVintageTeesProduct(product))

  // Combine API products with demo products
  const allProducts = [
    ...publicApiProductsWithSeo,
    ...(showDemoProducts ? products : [])
  ]

  // Filter and sort products
  const filteredProducts = allProducts
    .filter(p => selectedCategory === 'ALL' || p.category === selectedCategory)
    .filter(p => !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      switch (sortBy) {
        case 'price-low': return a.price - b.price
        case 'price-high': return b.price - a.price
        case 'newest':
        default:
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      }
    })



  const fetchHeroContent = useCallback(async (options?: { skipCache?: boolean }) => {
    const skipCache = options?.skipCache === true
    const cachedHero = skipCache ? null : getCached<any>(CACHE_KEYS.HERO)

    if (cachedHero) {
      setHeroContent(cachedHero.hero)
      if (cachedHero.scale) setHeroLogoScale(cachedHero.scale)
      if (cachedHero.footerLinks) setFooterLinks(cachedHero.footerLinks)
      if (cachedHero.visibility) setHeroTextVisibility(cachedHero.visibility)
    }

    try {
      const response = await axios.get(`${API_URL}/hero`)
      let heroData = null, scale = null, links = null
      let visibility = {
        showTitle: true,
        showSubtitle: true,
        showDescription: true,
      }

      if (response.data.success) {
        heroData = response.data.data
        setHeroContent(heroData)
      }
      try {
        const scRes = await axios.get(`${API_BASE}/content/hero_logo_scale`)
        if (scRes.data?.success) {
          const v = parseFloat(scRes.data.data.value)
          if (!isNaN(v)) {
            scale = v
            setHeroLogoScale(v)
          }
        }
      } catch { }
      try {
        const flRes = await axios.get(`${API_BASE}/content/footer_links`)
        if (flRes.data?.success && flRes.data?.data?.value) {
          links = JSON.parse(flRes.data.data.value)
          setFooterLinks(links)
        }
      } catch { }
      try {
        const tvRes = await axios.get(`${API_BASE}/content/hero_text_visibility`)
        if (tvRes.data?.success && tvRes.data?.data?.value) {
          const parsed = JSON.parse(tvRes.data.data.value || '{}')
          visibility = {
            showTitle: parsed.showTitle !== false,
            showSubtitle: parsed.showSubtitle !== false,
            showDescription: parsed.showDescription !== false,
          }
        }
      } catch { }
      setHeroTextVisibility(visibility)

      // Cache the results for 5 minutes
      setCache(CACHE_KEYS.HERO, { hero: heroData, scale, footerLinks: links, visibility })
    } catch (error) {
      console.error('Failed to fetch hero content:', error)
      // Keep cached hero if available; otherwise avoid rendering stale fallback copy in production
      if (!cachedHero) {
        setHeroContent({
          title: '',
          subtitle: '',
          description: '',
          ctaText: 'EXPLORE COLLECTION',
          backgroundMedia: [],
          showGeometricLogo: false,
          animationType: 'fadeIn',
          textAnimation: 'slideUp'
        })
        setHeroTextVisibility({
          showTitle: true,
          showSubtitle: true,
          showDescription: true,
        })
      }
    }
  }, [])

  // Fetch hero content from API on initial load
  useEffect(() => {
    fetchHeroContent()
  }, [fetchHeroContent])

  // Refresh hero content when admin editor saves updates
  useEffect(() => {
    const onHeroUpdated = () => {
      sessionStorage.removeItem('rslnt_cache_hero')
      fetchHeroContent({ skipCache: true })
    }
    window.addEventListener('rslnt:hero-updated', onHeroUpdated)
    return () => window.removeEventListener('rslnt:hero-updated', onHeroUpdated)
  }, [fetchHeroContent])

  // Capture checkout success/cancelled and show result page
  useEffect(() => {
    try {
      const url = new URL(window.location.href)
      const sessionId = url.searchParams.get('session_id')

      if (url.searchParams.get('checkout_success') === '1') {
        setCheckoutResult({ type: 'success', sessionId: sessionId || undefined })
        // Clean URL
        url.searchParams.delete('checkout_success')
        url.searchParams.delete('session_id')
        window.history.replaceState({}, '', url.toString())
      } else if (url.searchParams.get('checkout_cancelled') === '1') {
        setCheckoutResult({ type: 'cancelled' })
        // Clean URL
        url.searchParams.delete('checkout_cancelled')
        window.history.replaceState({}, '', url.toString())
      }
    } catch { }
  }, [])

  useEffect(() => {
    if (!IS_LOCAL_PREVIEW) {
      localStorage.removeItem(DEMO_PRODUCTS_STORAGE_KEY)
      setShowDemoProducts(false)
    }
  }, [])

  // Sanitize accidental email path navigations (e.g., "/user@example.com")
  useEffect(() => {
    try {
      const path = (window.location.pathname || '').slice(1)
      if (path && path.includes('@') && path.includes('.')) {
        navigate('/', { replace: true })
      }
    } catch { }
  }, [navigate])

  // Sync URL with view state on navigation
  useEffect(() => {
    const path = location.pathname
    const params = new URLSearchParams(location.search)

    if (path.startsWith('/reset-password')) {
      setCurrentView('reset-password')
      return
    }

    if (path.startsWith(VINTAGE_TEES_PATH)) {
      if (!hasVintageTeesAccess) {
        applySeo({
          title: 'Vintage Tees - RESILIENT',
          description: 'This private RESILIENT drop is available from the gate.',
          path: VINTAGE_TEES_PATH,
          noIndex: true,
        })
        navigate('/', { replace: true })
        return
      }

      setCurrentView('vintage-tees')
      return
    }

    // Handle product page
    if (path.startsWith('/product/')) {
      const productId = path.split('/product/')[1]
      if (productId && (!selectedProduct || selectedProduct.id !== productId)) {
        // Fetch product if not already loaded
        axios.get(`${API_URL}/products/${productId}`)
          .then(res => {
            if (res.data?.success) {
              if (isVintageTeesProduct(res.data.data) && !hasVintageTeesAccess) {
                applySeo({
                  title: 'Vintage Tees - RESILIENT',
                  description: 'This private RESILIENT drop is available from the gate.',
                  path,
                  noIndex: true,
                })
                navigate('/', { replace: true })
                return
              }

              setSelectedProduct(res.data.data)
              setCurrentView('product-detail')
            }
          })
          .catch(() => {
            navigate('/', { replace: true })
          })
      } else {
        if (isVintageTeesProduct(selectedProduct) && !hasVintageTeesAccess) {
          applySeo({
            title: 'Vintage Tees - RESILIENT',
            description: 'This private RESILIENT drop is available from the gate.',
            path,
            noIndex: true,
          })
          navigate('/', { replace: true })
          return
        }

        setCurrentView('product-detail')
      }
      return
    }

    // Handle collection/products page
    if (path.startsWith('/collection') || path.startsWith('/products')) {
      setCurrentView('products')
      const category = params.get('category')
      if (category) {
        setSelectedCategory(category)
      }
      return
    }

    if (path.startsWith('/about')) {
      setCurrentView('about')
      return
    }

    if (path.startsWith('/faq')) {
      setCurrentView('faq')
      return
    }

    if (path.startsWith('/shipping')) {
      setCurrentView('shipping')
      return
    }

    if (path.startsWith('/returns')) {
      setCurrentView('returns')
      return
    }

    if (path.startsWith('/privacy')) {
      setCurrentView('privacy')
      return
    }

    if (path.startsWith('/terms')) {
      setCurrentView('terms')
      return
    }

    if (path.startsWith('/wishlist')) {
      setCurrentView('wishlist')
      return
    }

    // Handle admin page
    if (isAdminPath(path)) {
      setIsAdminView(true)
      if (path.startsWith('/analytics')) {
        navigate('/admin', { replace: true })
      }
      return
    }

    // Default to home
    if (path === '/' || path === '') {
      setCurrentView('home')
      return
    }

    setCurrentView('notfound')
  }, [location.pathname, location.search, navigate, hasVintageTeesAccess])

  // Helper function to navigate with URL update
  const navigateTo = useCallback((view: string, options?: { category?: string; product?: any }) => {
    if (view === 'home') {
      navigate('/')
      setCurrentView('home')
    } else if (view === 'products') {
      const category = options?.category || selectedCategory
      navigate(`/collection${category !== 'ALL' ? `?category=${category}` : ''}`)
      setCurrentView('products')
      if (category) setSelectedCategory(category)
    } else if (view === 'product-detail' && options?.product) {
      setSelectedProduct(options.product)
      navigate(`/product/${options.product.id}`)
      setCurrentView('product-detail')
    } else if (view === 'admin') {
      navigate('/admin')
      setIsAdminView(true)
    }
  }, [navigate, selectedCategory])

  const fetchProducts = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/products`)
      if (response.data.success) {
        setApiProducts(response.data.data)
      }
    } catch (error) {
      console.error('Failed to fetch products:', error)
    } finally {
      setProductsLoaded(true)
    }
  }, [])

  // Fetch products from API and refresh them when the tab becomes active again.
  useEffect(() => {
    void fetchProducts()

    const handleVisibilityRefresh = () => {
      if (document.visibilityState === 'visible') {
        void fetchProducts()
      }
    }

    const handleFocusRefresh = () => {
      void fetchProducts()
    }

    document.addEventListener('visibilitychange', handleVisibilityRefresh)
    window.addEventListener('focus', handleFocusRefresh)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityRefresh)
      window.removeEventListener('focus', handleFocusRefresh)
    }
  }, [fetchProducts])

  // Check for auth session on mount
  useEffect(() => {
    const savedUser = localStorage.getItem('auth_user')
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser))
      } catch {
        localStorage.removeItem('auth_user')
      }
    }
    try {
      const savedCart = localStorage.getItem('cart_items')
      if (savedCart) setCart(JSON.parse(savedCart))
    } catch { }
    try {
      const savedOrders = localStorage.getItem('order_history')
      if (savedOrders) setOrderHistory(JSON.parse(savedOrders))
    } catch { }
  }, [])

  useEffect(() => {
    try { localStorage.setItem('cart_items', JSON.stringify(cart)) } catch { }
  }, [cart])
  useEffect(() => {
    try { localStorage.setItem('order_history', JSON.stringify(orderHistory)) } catch { }
  }, [orderHistory])

  useEffect(() => {
    const refresh = async () => {
      const hasStoredSessionHint = Boolean(
        localStorage.getItem('auth_user') ||
        localStorage.getItem(SESSION_HINT_KEY)
      )

      if (!hasStoredSessionHint) {
        return
      }

      try {
        const res = await axios.get(`${API_URL}/auth/me`, getAuthRequestConfig())
        if (res.data?.success) {
          setUser(res.data.data)
          localStorage.setItem('auth_user', JSON.stringify(res.data.data))
          localStorage.setItem(SESSION_HINT_KEY, '1')
        }
      } catch {
        setUser(null)
        localStorage.removeItem('auth_user')
        localStorage.removeItem(SESSION_HINT_KEY)
      }
    }
    refresh()
  }, [API_URL])

  // Fetch user orders from server when logged in
  useEffect(() => {
    const fetchOrders = async () => {
      if (!user) return
      try {
        const res = await axios.get(`${API_URL}/orders`, getAuthRequestConfig())
        if (res.data?.success && res.data.data) {
          setOrderHistory(res.data.data)
        }
      } catch (err) {
        // Fall back to localStorage if server fails
        console.log('Could not fetch orders from server, using localStorage')
      }
    }
    fetchOrders()
  }, [token, user, API_URL])

  useEffect(() => {
    if (apiProducts.length === 0) {
      return
    }

    setCart((currentCart) => {
      const nextCart = mergeCartWithLiveProducts(currentCart, apiProducts)
      const hasChanges = nextCart.some((item, index) => {
        const currentItem = currentCart[index]
        return currentItem && (
          item.price !== currentItem.price ||
          item.name !== currentItem.name ||
          JSON.stringify(item.images) !== JSON.stringify(currentItem.images)
        )
      })

      return hasChanges ? nextCart : currentCart
    })

    setSelectedProduct((currentProduct: any) => {
      if (!currentProduct) {
        return currentProduct
      }

      const liveProduct = apiProducts.find((product) => product.id === currentProduct.id)
      return liveProduct ? { ...currentProduct, ...liveProduct } : currentProduct
    })
  }, [apiProducts, mergeCartWithLiveProducts])

  useEffect(() => {
    const loadShippingCountries = async () => {
      try {
        const response = await axios.get(`${API_URL}/shipping/rates`)
        if (!response.data?.success) {
          return
        }

        const options = buildShippingCountryOptions(response.data.data || [])
        setShippingCountryOptions(options)

        if (options.length === 0) {
          return
        }

        if (!options.some((option) => option.code === shippingCountry)) {
          setShippingCountry(options.some((option) => option.code === 'US') ? 'US' : options[0].code)
        }
      } catch (error) {
        console.error('Failed to load shipping countries:', error)
      }
    }

    void loadShippingCountries()
  }, [])

  useEffect(() => {
    if (cart.length === 0) {
      setShippingRates([])
      setSelectedShippingRateId('')
      setShippingError('')
      return
    }

    if (shippingCountry.trim().length !== 2) {
      setShippingRates([])
      setSelectedShippingRateId('')
      setShippingError('Enter a valid 2-letter country code to load shipping options.')
      return
    }

    const loadShippingQuote = async () => {
      try {
        setShippingLoading(true)
        setShippingError('')
        const response = await axios.post(`${API_URL}/shipping/quote`, {
          countryCode: shippingCountry,
          cartSubtotalCents: Math.round(cart.reduce((sum, item) => sum + item.price, 0) * 100),
        })

        const nextRates = response.data?.success ? (response.data.data?.rates || []) : []
        setShippingRates(nextRates)

        if (nextRates.length === 0) {
          setSelectedShippingRateId('')
          setShippingError('No shipping options are available for that destination.')
          return
        }

        setSelectedShippingRateId((current) => (
          nextRates.some((rate: ShippingQuoteRate) => rate.id === current) ? current : nextRates[0].id
        ))
      } catch (error: any) {
        setShippingRates([])
        setSelectedShippingRateId('')
        setShippingError(error.response?.data?.error || 'Failed to load shipping options.')
      } finally {
        setShippingLoading(false)
      }
    }

    void loadShippingQuote()
  }, [cart, shippingCountry])


  const handleLoginSuccess = (userData: any, _authToken?: string | null) => {
    setUser(userData)
    setToken(null)
    localStorage.removeItem('auth_token')
    localStorage.setItem('auth_user', JSON.stringify(userData))
    localStorage.removeItem('admin_user')
    localStorage.setItem(SESSION_HINT_KEY, '1')
    clearCache()

    // Kick off server cart sync after login so the UI can transition immediately.
    void (async () => {
      try {
        if (cart.length > 0) {
          await axios.post(`${API_URL}/cart/merge`, {
            items: cart.map(item => ({
              productId: item.id,
              variantId: item.variantId,
              quantity: 1,
              size: item.selectedSize,
              color: item.selectedColor,
            }))
          }, getAuthRequestConfig())
        }

        const res = await axios.get(`${API_URL}/cart`, getAuthRequestConfig())
        if (res.data.success && res.data.data.length > 0) {
          const serverCart = res.data.data.map((item: any) => ({
            id: item.productId,
            variantId: item.variantId,
            name: item.name,
            price: item.price,
            images: item.images,
            selectedSize: item.size,
            selectedColor: item.color,
            cartId: Date.now() + Math.random(),
          }))
          setCart(serverCart)
        }
      } catch (err) {
        console.error('Cart sync error:', err)
      }
    })()
  }

  const handleLogout = () => {
    void axios.post(`${API_URL}/auth/logout`, {}, { withCredentials: true }).catch(() => { })
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    localStorage.removeItem('admin_user')
    localStorage.removeItem(SESSION_HINT_KEY)
    clearCache()
    setUser(null)
    setToken(null)
    setIsAdminView(isAdminPath(window.location.pathname))
  }

  const toggleDemoProducts = () => {
    if (!IS_LOCAL_PREVIEW) return
    const newValue = !showDemoProducts
    setShowDemoProducts(newValue)
    localStorage.setItem(DEMO_PRODUCTS_STORAGE_KEY, JSON.stringify(newValue))
  }

  // Check if user is admin (manager or super_admin)
  const isAdmin = user && (user.role === 'manager' || user.role === 'super_admin')

  const addToCart = (product: any) => {
    setCart([...cart, { ...product, cartId: Date.now() }])
    trackEvent('add_to_cart', {
      productId: product.id,
      metadata: {
        name: product.name,
        price: product.price
      }
    })
  }

  const removeFromCart = (cartId: number) => {
    setCart(cart.filter(item => item.cartId !== cartId))
  }

  const clearCartAfterCheckout = useCallback(() => setCart([]), [])

  const cartTotal = cart.reduce((sum, item) => sum + item.price, 0)
  const validatePromoCode = useCallback(async (codeToValidate: string): Promise<AppliedDiscount> => {
    const groupedItems = buildGroupedCartItems(cart)
    const res = await axios.post(`${API_URL}/discounts/validate`, {
      code: codeToValidate,
      orderAmount: Math.round(cartTotal * 100),
      items: groupedItems.map((item) => ({
        id: item.id,
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    })

    return res.data.data
  }, [cart, cartTotal])
  const discountAmountCents = appliedDiscount?.appliesTo === 'order' ? (appliedDiscount.discountAmount || 0) : 0
  const discountedSubtotal = Math.max(cartTotal - discountAmountCents / 100, 0)
  const selectedShippingRate = shippingRates.find((rate) => rate.id === selectedShippingRateId) || null
  const shippingTotal = selectedShippingRate ? selectedShippingRate.priceCents / 100 : 0
  const shippingDiscountAmountCents = appliedDiscount?.appliesTo === 'shipping'
    ? (selectedShippingRate?.priceCents || 0)
    : 0
  const checkoutTotal = discountedSubtotal + Math.max(shippingTotal - shippingDiscountAmountCents / 100, 0)
  const shippingCountryLabel = shippingCountryOptions.find((option) => option.code === shippingCountry)?.label
  const checkoutEmail = `${user?.email || guestCheckoutEmail}`.trim()
  const isCheckoutEmailValid = checkoutEmail.length > 0 && EMAIL_PATTERN.test(checkoutEmail)
  const appliedDiscountCode = appliedDiscount?.code

  useEffect(() => {
    if (!appliedDiscountCode) {
      return
    }

    if (cart.length === 0) {
      setAppliedDiscount(null)
      setPromoCodeInput('')
      return
    }

    const codeToValidate = appliedDiscountCode
    let isCurrent = true
    const timeoutId = window.setTimeout(async () => {
      try {
        const refreshedDiscount = await validatePromoCode(codeToValidate)
        if (!isCurrent) return
        setAppliedDiscount(refreshedDiscount)
        setPromoError('')
      } catch (error: any) {
        if (!isCurrent) return
        setAppliedDiscount(null)
        setPromoCodeInput(codeToValidate)
        setPromoError(error.response?.data?.error || 'Promo no longer applies to this cart.')
      }
    }, 250)

    return () => {
      isCurrent = false
      window.clearTimeout(timeoutId)
    }
  }, [appliedDiscountCode, cart.length, validatePromoCode])

  useEffect(() => {
    setShowMobileMenu(false)
  }, [currentView, location.pathname, location.search])

  // Admin dashboard view
  if (isAdminView) {
    if (!isAdmin) {
      return (
        <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading Admin...</div>}>
          <AdminLogin onLoginSuccess={handleLoginSuccess} />
        </Suspense>
      )
    }
    return <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading Admin...</div>}>
      <AdminDashboard
        key={user?.id || user?.email || 'admin'}
        user={user}
        token={token || ''}
        onLogout={() => {
          handleLogout()
        }}
        onBackToHome={() => {
          navigate('/')
          setIsAdminView(false)
          setCurrentView('home')
          sessionStorage.removeItem('rslnt_cache_hero')
          void fetchHeroContent({ skipCache: true })
        }}
        showDemoProducts={showDemoProducts}
        onToggleDemoProducts={toggleDemoProducts}
        canToggleDemoProducts={IS_LOCAL_PREVIEW}
        onSitePasswordGateChange={handleSitePasswordGateChange}
      />
    </Suspense>
  }

  // Checkout result page (success/cancelled/error)
  if (checkoutResult) {
    return (
      <CheckoutResult
        type={checkoutResult.type}
        sessionId={checkoutResult.sessionId}
        onContinueShopping={() => {
          setCheckoutResult(null)
          setCurrentView('home')
        }}
        onClearCart={clearCartAfterCheckout}
      />
    )
  }

  if (currentView === 'reset-password') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading...</div>}>
        <ResetPasswordPage />
      </Suspense>
    )
  }

  if (sitePasswordGateEnabled === null) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <p className="text-sm uppercase tracking-[0.4em] text-zinc-400">Loading site...</p>
      </div>
    )
  }

  if (currentView === 'vintage-tees' && !hasVintageTeesAccess) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <p className="text-sm uppercase tracking-[0.4em] text-zinc-400">Returning to gate...</p>
      </div>
    )
  }

  if (sitePasswordGateEnabled && !hasPasswordGateAccess && currentView !== 'vintage-tees') {
    return <PasswordGate onSuccess={() => setHasPasswordGateAccess(true)} />
  }

  return (
    <div className={(currentView === 'home' || currentView === 'products' || currentView === 'product-detail') ? 'min-h-screen bg-white text-black' : 'min-h-screen bg-black text-white'}>
      {/* Main Content */}
      <>
        {/* Header */}
        {currentView !== 'vintage-tees' && (
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="fixed top-0 left-0 right-0 z-40 bg-white border-b border-zinc-200"
        >
          {currentView !== 'product-detail' && <PromoDiscountBanner />}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
            <div className="flex items-center justify-between md:hidden">
              <button
                type="button"
                onClick={() => setShowMobileMenu((current) => !current)}
                className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 border border-zinc-300"
                aria-label="Toggle navigation menu"
              >
                <span className="h-px w-4 bg-black" />
                <span className="h-px w-4 bg-black" />
                <span className="h-px w-4 bg-black" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="flex items-center justify-center"
              >
                <img
                  src="/rslntstudiosblacklightningbold.png"
                  alt="RSLNT Studios"
                  loading="lazy"
                  decoding="async"
                  className="h-[26px] w-auto max-w-[154px] sm:max-w-[165px]"
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCart(true)
                  setShowMobileMenu(false)
                }}
                className="relative px-1 text-xs tracking-wide text-black hover:text-gray-600"
              >
                BAG
                {cart.length > 0 && (
                  <motion.span
                    key={cart.length}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                    className="absolute -top-2 -right-2 bg-black text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold"
                  >
                    {cart.length}
                  </motion.span>
                )}
              </button>
            </div>

            {showMobileMenu && (
              <div className="mt-4 border-t border-zinc-200 pt-4 md:hidden">
                <div className="grid gap-2">
                  <button onClick={() => { setShowMobileMenu(false); navigateTo('home') }} className="border border-zinc-300 px-4 py-3 text-left text-xs font-bold tracking-[0.24em] text-black hover:bg-black hover:text-white">FEATURED</button>
                  <button onClick={() => { setShowMobileMenu(false); navigateTo('products') }} className="border border-zinc-300 px-4 py-3 text-left text-xs font-bold tracking-[0.24em] text-black hover:bg-black hover:text-white">COLLECTIONS</button>
                  <button onClick={() => { setShowMobileMenu(false); navigateTo('products', { category: 'TOPS' }) }} className="border border-zinc-300 px-4 py-3 text-left text-xs font-bold tracking-[0.24em] text-black hover:bg-black hover:text-white">MENSWEAR</button>
                  <button onClick={() => { setShowMobileMenu(false); navigateTo('products', { category: 'BOTTOMS' }) }} className="border border-zinc-300 px-4 py-3 text-left text-xs font-bold tracking-[0.24em] text-black hover:bg-black hover:text-white">WOMENSWEAR</button>
                </div>

                <div className="mt-4 grid gap-3">
                  {showSearch ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Search products..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && searchQuery.trim()) {
                            const resultsCount = publicApiProductsWithSeo.filter(p =>
                              p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              p.description?.toLowerCase().includes(searchQuery.toLowerCase())
                            ).length
                            trackSearch(searchQuery.trim(), resultsCount)
                            setShowMobileMenu(false)
                            navigateTo('products')
                          }
                        }}
                        className="min-w-0 flex-1 border border-zinc-300 bg-zinc-100 px-3 py-2 text-sm text-black"
                        autoFocus
                      />
                      <button onClick={() => { setShowSearch(false); setSearchQuery('') }} className="px-2 text-xs text-gray-500 hover:text-black">x</button>
                    </div>
                  ) : (
                    <button onClick={() => setShowSearch(true)} className="text-left text-xs font-bold tracking-[0.24em] text-black hover:text-gray-600">SEARCH</button>
                  )}

                  {user ? (
                    <button onClick={() => { setCurrentView('account'); setShowMobileMenu(false) }} className="text-left text-xs font-bold tracking-[0.24em] text-black hover:text-gray-600">ACCOUNT</button>
                  ) : (
                    <div className="flex flex-wrap gap-4">
                      <button onClick={() => { setShowLoginModal(true); setShowMobileMenu(false) }} className="text-xs font-bold tracking-[0.24em] text-black hover:text-gray-600">LOGIN</button>
                      <button onClick={() => { setShowRegisterModal(true); setShowMobileMenu(false) }} className="text-xs font-bold tracking-[0.24em] text-black hover:text-gray-600">REGISTER</button>
                    </div>
                  )}

                  {isAdmin && (
                    <button
                      onClick={() => {
                        setIsAdminView(true)
                        setShowMobileMenu(false)
                      }}
                      className="text-left text-xs font-bold tracking-[0.24em] text-yellow-600 hover:text-yellow-500"
                    >
                      ADMIN
                    </button>
                  )}

                  {user && (
                    <button onClick={() => { setShowMobileMenu(false); handleLogout() }} className="text-left text-xs font-bold tracking-[0.24em] text-black hover:text-gray-600">LOGOUT</button>
                  )}
                </div>
              </div>
            )}

            <div className="hidden md:grid md:grid-cols-3 md:items-center">
              <nav className="flex gap-6">
                <button onClick={() => navigateTo('home')} className="text-xs tracking-wide text-black hover:text-gray-600">FEATURED</button>
                <button onClick={() => navigateTo('products')} className="text-xs tracking-wide text-black hover:text-gray-600">COLLECTIONS</button>
                <button onClick={() => navigateTo('products', { category: 'TOPS' })} className="text-xs tracking-wide text-black hover:text-gray-600">MENSWEAR</button>
                <button onClick={() => navigateTo('products', { category: 'BOTTOMS' })} className="text-xs tracking-wide text-black hover:text-gray-600">WOMENSWEAR</button>
              </nav>
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className="flex items-center justify-center"
                >
                  <img
                    src="/rslntstudiosblacklightningbold.png"
                    alt="RSLNT Studios"
                    loading="lazy"
                    decoding="async"
                    className="h-[26px] w-auto sm:h-[30px]"
                  />
                </button>
              </div>
              <div className="flex items-center justify-end gap-6">
                <div className="relative">
                  {showSearch ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Search products..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && searchQuery.trim()) {
                            const resultsCount = publicApiProductsWithSeo.filter(p =>
                              p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              p.description?.toLowerCase().includes(searchQuery.toLowerCase())
                            ).length
                            trackSearch(searchQuery.trim(), resultsCount)
                            navigateTo('products')
                          }
                        }}
                        className="w-48 px-3 py-1 text-sm bg-zinc-100 border border-zinc-300 rounded text-black"
                        autoFocus
                      />
                      <button onClick={() => { setShowSearch(false); setSearchQuery('') }} className="text-xs text-gray-500 hover:text-black">x</button>
                    </div>
                  ) : (
                    <button onClick={() => setShowSearch(true)} className="text-xs tracking-wide text-black hover:text-gray-600">SEARCH</button>
                  )}
                </div>
                {user ? (
                  <button onClick={() => setCurrentView('account')} className="text-xs tracking-wide text-black hover:text-gray-600">ACCOUNT</button>
                ) : (
                  <>
                    <button onClick={() => setShowLoginModal(true)} className="text-xs tracking-wide text-black hover:text-gray-600">LOGIN</button>
                    <button onClick={() => setShowRegisterModal(true)} className="text-xs tracking-wide text-black hover:text-gray-600">REGISTER</button>
                  </>
                )}
                <button onClick={() => setShowCart(true)} className="relative text-xs tracking-wide text-black hover:text-gray-600">
                  BAG
                  {cart.length > 0 && (
                    <motion.span
                      key={cart.length}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                      className="absolute -top-2 -right-3 bg-black text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold"
                    >
                      {cart.length}
                    </motion.span>
                  )}
                </button>
                {isAdmin && (
                  <button
                    onClick={() => setIsAdminView(true)}
                    className="text-xs tracking-wide text-yellow-600 hover:text-yellow-500"
                  >
                    ADMIN
                  </button>
                )}
                {user && (
                  <button onClick={handleLogout} className="text-xs tracking-wide text-black hover:text-gray-600">LOGOUT</button>
                )}
              </div>
            </div>
          </div>
        </motion.header>
        )}

        {currentView === 'vintage-tees' && (
          <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading vintage drop...</div>}>
            <VintageTeesPage
              products={vintageTeesProducts}
              productsLoaded={productsLoaded}
              cartCount={cart.length}
              onOpenCart={() => setShowCart(true)}
              onAddToCart={addToCart}
            />
          </Suspense>
        )}

        {/* Hero Section */}
        {currentView === 'home' && heroContent && (
          <motion.section
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1 }}
            className="relative min-h-screen flex items-center justify-center pt-20 overflow-hidden"
          >
            {/* Dynamic Background with fallback */}
            {(() => {
              const fallbackBackground = [
                { id: 'fallback-img-1', type: 'image', url: 'https://images.pexels.com/photos/417078/pexels-photo-417078.jpeg?auto=compress&cs=tinysrgb&w=1600' },
                { id: 'fallback-img-2', type: 'image', url: 'https://images.pexels.com/photos/2983464/pexels-photo-2983464.jpeg?auto=compress&cs=tinysrgb&w=1600' },
                { id: 'fallback-vid-1', type: 'video', url: 'https://cdn.coverr.co/videos/coverr-fashion-walk-6691/1080p.mp4' }
              ]
              const bg = (heroContent.backgroundMedia && heroContent.backgroundMedia.length > 0)
                ? heroContent.backgroundMedia
                : fallbackBackground
              const bgType = heroContent.backgroundType || (bg.length > 1 ? 'slideshow' : (bg[0]?.type || 'image'))
              return (
                <HeroBackground
                  backgroundMedia={bg}
                  backgroundType={bgType}
                  layerEffect={heroContent.layerEffect || 'none'}
                  splitEffect={heroContent.splitEffect || 'none'}
                  transitionInterval={heroContent.transitionInterval || 5}
                  blendMode={heroContent.blendMode || 'normal'}
                  overlayOpacity={heroContent.overlayOpacity || 0.3}
                  animationType={heroContent.animationType || 'fadeIn'}
                />
              )
            })()}



            {/* Custom Logo */}
            {heroContent.customLogo && (() => {
              const animation = heroContent.logoAnimation || 'none'
              const safeScale = Number.isFinite(heroLogoScale)
                ? Math.max(0.5, Math.min(4, heroLogoScale))
                : 1
              const logoSizeRem = 8 * safeScale

              const animateProps =
                animation === 'float' ? { y: [0, -12, 0], opacity: 1 } :
                  animation === 'rotate' ? { rotate: [0, 360], opacity: 1 } :
                    animation === 'pulse' ? { scale: [0.95, 1.08, 0.95], opacity: 1 } :
                      animation === 'glow' ? { boxShadow: ['0 0 0px #fff', '0 0 12px #fff', '0 0 0px #fff'], opacity: 1 } :
                        animation === 'bounce' ? { y: [0, -20, 0], opacity: 1 } :
                          animation === 'spin' ? { rotate: [0, 360], opacity: 1 } :
                            animation === 'fade' ? { opacity: [0.4, 1, 0.4] } :
                              animation === 'slide' ? { x: [-10, 10, -10], opacity: 1 } :
                                animation === 'zoom' ? { scale: [0.9, 1.1, 0.9], opacity: 1 } :
                                  { opacity: 1 }

              const transitionProps: any = animation === 'none'
                ? { duration: 0.3 }
                : { duration: 3, repeat: Infinity, ease: 'easeInOut' }

              return (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={animateProps}
                  transition={transitionProps}
                  className="absolute top-32 left-1/2 transform -translate-x-1/2 z-10"
                  style={{ transformOrigin: 'center' }}
                >
                  <img
                    src={heroContent.customLogo.url}
                    alt="Logo"
                    loading="lazy"
                    className="object-contain"
                    style={{ width: `${logoSizeRem}rem`, height: `${logoSizeRem}rem` }}
                  />
                </motion.div>
              )
            })()}

            <motion.div
              initial="hidden"
              animate="show"
              variants={{
                hidden: { opacity: 0 },
                show: {
                  opacity: 1,
                  transition: { staggerChildren: 0.15 }
                }
              }}
              className="relative z-10 text-center px-6 translate-y-20 md:translate-y-28 lg:translate-y-32"
              style={{ color: heroContent.textColor || '#FFFFFF' }}
            >
              {heroTextVisibility.showTitle && heroContent.title?.trim() && (
                <motion.h2
                  variants={{
                    hidden: { opacity: 0, y: 80 },
                    show: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 1.4, ease: [0.16, 1, 0.3, 1] }
                    }
                  }}
                  className="text-[4rem] md:text-[8rem] font-black leading-none tracking-tight"
                  style={{ color: heroContent.textColor || '#FFFFFF' }}
                >
                  {heroContent.title}
                </motion.h2>
              )}
              {heroTextVisibility.showSubtitle && heroContent.subtitle?.trim() && (
                <motion.h3
                  variants={{
                    hidden: { opacity: 0, y: 80 },
                    show: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 1.4, ease: [0.16, 1, 0.3, 1] }
                    }
                  }}
                  className="text-[4rem] md:text-[8rem] font-black leading-none tracking-tight"
                  style={{ color: heroContent.textColor || '#FFFFFF' }}
                >
                  {heroContent.subtitle}
                </motion.h3>
              )}
              {heroTextVisibility.showDescription && heroContent.description?.trim() && (
                <motion.p
                  variants={{
                    hidden: { opacity: 0, y: 80 },
                    show: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 1.4, ease: [0.16, 1, 0.3, 1] }
                    }
                  }}
                  className="text-xl md:text-2xl mt-8 opacity-80"
                  style={{ color: heroContent.textColor || '#d1d5db' }}
                >
                  {heroContent.description}
                </motion.p>
              )}
              <motion.button
                variants={{
                  hidden: { opacity: 0, y: 80 },
                  show: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 1.4, ease: [0.16, 1, 0.3, 1] }
                  }
                }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setCurrentView('products')
                  window.history.pushState({}, '', '/collection')
                }}
                className="mt-12 px-10 py-3 bg-white text-black text-sm font-bold hover:bg-gray-200 transition-colors tracking-wide"
              >
                {heroContent.ctaText || 'EXPLORE COLLECTION'}
              </motion.button>
            </motion.div>
          </motion.section>
        )}

        {currentView === 'home' && homeGridEnabled && (
          <HomeGrid />
        )}

        {/* Products Grid */}
        {currentView === 'products' && (
          <motion.section
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="min-h-screen pt-32 px-6 pb-20"
          >
            <div className="max-w-7xl mx-auto">
              <motion.h2
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-4xl font-black mb-12 text-center tracking-tighter uppercase"
              >
                COLLECTION
              </motion.h2>

              {/* Category Filter */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="flex gap-4 mb-12 overflow-x-auto pb-2"
              >
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-6 py-2 text-xs font-bold uppercase tracking-widest transition-all border ${selectedCategory === cat
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-black border-gray-200 hover:border-black'
                      }`}
                  >
                    {cat}
                  </button>
                ))}
              </motion.div>

              {/* Sort & Count */}
              <div className="flex justify-between items-center mb-8">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">{filteredProducts.length} PRODUCTS</span>
                <div className="relative">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="appearance-none bg-transparent border-b border-gray-300 text-black text-xs font-bold uppercase tracking-wider py-1 pr-6 focus:outline-none focus:border-black cursor-pointer"
                  >
                    <option value="newest">Newest First</option>
                    <option value="price-low">Price: Low to High</option>
                    <option value="price-high">Price: High to Low</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-0 text-black">
                    <svg className="fill-current h-3 w-3" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" /></svg>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 border border-black bg-white overflow-hidden">
                {filteredProducts.map((product, index) => (
                  <div key={product.id} className="-ml-px -mt-px">
                    <ProductCard
                      product={product}
                      index={index}
                      onClick={() => navigateTo('product-detail', { product })}
                      user={user}
                      token={token || undefined}
                    />
                  </div>
                ))}
              </div>
            </div>
          </motion.section>
        )}

        {currentView === 'account' && user && (
          <motion.section
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="min-h-screen pt-28 px-6 pb-20"
          >
            <div className="max-w-6xl mx-auto">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-4xl font-black">My Account</h2>
                <button onClick={handleLogout} className="text-sm hover:text-gray-300">Logout</button>
              </div>
              <div className="grid md:grid-cols-2 gap-8">
                {/* Profile Section - Now Editable */}
                <div className="space-y-6">
                  <div className="bg-zinc-900 p-6 border border-zinc-800">
                    <h3 className="text-xl font-bold mb-4">Profile Details</h3>
                    <form onSubmit={async (e) => {
                      e.preventDefault()
                      const form = e.target as HTMLFormElement
                      const firstName = (form.elements.namedItem('firstName') as HTMLInputElement).value
                      const lastName = (form.elements.namedItem('lastName') as HTMLInputElement).value
                      const email = (form.elements.namedItem('email') as HTMLInputElement).value
                      const phone = (form.elements.namedItem('phone') as HTMLInputElement).value || null
                      const birthDate = (form.elements.namedItem('birthDate') as HTMLInputElement).value || null
                      try {
                        const res = await axios.put(`${API_URL}/auth/profile`, { firstName, lastName, email, phone, birthDate }, getAuthRequestConfig())
                        if (res.data.success) {
                          setUser({ ...user, ...res.data.data })
                          alert('Profile updated!')
                        }
                      } catch (err: any) {
                        alert(err.response?.data?.error || 'Failed to update profile')
                      }
                    }} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm text-gray-400 mb-1">First Name</label>
                          <input name="firstName" defaultValue={user.firstName || ''} className="w-full bg-zinc-800 border border-zinc-700 px-4 py-2 rounded" />
                        </div>
                        <div>
                          <label className="block text-sm text-gray-400 mb-1">Last Name</label>
                          <input name="lastName" defaultValue={user.lastName || ''} className="w-full bg-zinc-800 border border-zinc-700 px-4 py-2 rounded" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm text-gray-400 mb-1">Email</label>
                        <input name="email" type="email" defaultValue={user.email} className="w-full bg-zinc-800 border border-zinc-700 px-4 py-2 rounded" />
                      </div>

                      {/* Optional Contact Info */}
                      <div className="pt-4 border-t border-zinc-700">
                        <p className="text-xs text-gray-500 mb-3">
                          <strong>Optional:</strong> Add your phone and birthday for faster support during order issues - no more waiting for email replies!
                        </p>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm text-gray-400 mb-1">Phone Number <span className="text-gray-600">(optional)</span></label>
                            <input name="phone" type="tel" placeholder="+1 (555) 123-4567" defaultValue={user.phone || ''} className="w-full bg-zinc-800 border border-zinc-700 px-4 py-2 rounded" />
                          </div>
                          <div>
                            <label className="block text-sm text-gray-400 mb-1">Birthday <span className="text-gray-600">(optional)</span></label>
                            <input name="birthDate" type="date" defaultValue={user.birthDate || ''} className="w-full bg-zinc-800 border border-zinc-700 px-4 py-2 rounded" />
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-gray-500">Role: {user.role}</p>
                      <button type="submit" className="w-full py-2 bg-white text-black font-bold hover:bg-gray-200">Save Changes</button>
                    </form>
                  </div>

                  {/* Password Change */}
                  <div className="bg-zinc-900 p-6 border border-zinc-800">
                    <h3 className="text-xl font-bold mb-4">Change Password</h3>
                    <form onSubmit={async (e) => {
                      e.preventDefault()
                      const form = e.target as HTMLFormElement
                      const currentPassword = (form.elements.namedItem('currentPassword') as HTMLInputElement).value
                      const newPassword = (form.elements.namedItem('newPassword') as HTMLInputElement).value
                      const confirmPassword = (form.elements.namedItem('confirmPassword') as HTMLInputElement).value
                      if (newPassword !== confirmPassword) {
                        alert('New passwords do not match')
                        return
                      }
                      try {
                        const res = await axios.put(`${API_URL}/auth/password`, { currentPassword, newPassword }, getAuthRequestConfig())
                        if (res.data.success) {
                          alert('Password changed successfully!')
                          form.reset()
                        }
                      } catch (err: any) {
                        alert(err.response?.data?.error || 'Failed to change password')
                      }
                    }} className="space-y-4">
                      <div>
                        <label className="block text-sm text-gray-400 mb-1">Current Password</label>
                        <input name="currentPassword" type="password" required className="w-full bg-zinc-800 border border-zinc-700 px-4 py-2 rounded" />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-400 mb-1">New Password</label>
                        <input name="newPassword" type="password" minLength={8} required className="w-full bg-zinc-800 border border-zinc-700 px-4 py-2 rounded" />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-400 mb-1">Confirm New Password</label>
                        <input name="confirmPassword" type="password" minLength={8} required className="w-full bg-zinc-800 border border-zinc-700 px-4 py-2 rounded" />
                      </div>
                      <button type="submit" className="w-full py-2 bg-zinc-800 text-white font-bold hover:bg-zinc-700 border border-zinc-600">Update Password</button>
                    </form>
                  </div>
                </div>

                {/* Order History */}
                <div className="bg-zinc-900 p-6 border border-zinc-800">
                  <h3 className="text-xl font-bold mb-4">Order History</h3>
                  {orderHistory.length === 0 ? (
                    <p className="text-sm text-gray-400">No orders yet.</p>
                  ) : (
                    <div className="space-y-4 max-h-[600px] overflow-y-auto">
                      {orderHistory.map((order) => (
                        <div key={order.id} className="border border-zinc-800 p-4">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <div className="font-bold">{order.orderNumber}</div>
                              <div className="text-xs text-gray-400">{new Date(order.createdAt).toLocaleDateString()}</div>
                            </div>
                            <div className="text-right">
                              <div className="font-bold">${order.total}</div>
                              <div className={`text-xs px-2 py-1 rounded ${order.status === 'delivered' ? 'bg-green-500/20 text-green-400' : order.status === 'shipped' ? 'bg-purple-500/20 text-purple-400' : 'bg-gray-500/20 text-gray-400'}`}>
                                {order.status?.toUpperCase()}
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-4 gap-2 mt-3">
                            {order.items.slice(0, 4).map((it: any, idx: number) => (
                              <img key={idx} src={it.image || it.images?.[0]} alt={it.name} loading="lazy" className="w-full h-16 object-cover bg-zinc-800" />
                            ))}
                          </div>
                          <a href={`/track/${order.orderNumber}`} className="mt-3 text-sm text-blue-400 hover:text-blue-300 block">
                            Track Order {'->'}
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.section>
        )}

        {/* About Section */}
        {currentView === 'about' && (
          <motion.section
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="min-h-screen pt-32 px-6 pb-20"
          >
            <div className="max-w-4xl mx-auto">
              <motion.h2
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-6xl font-black mb-12"
              >
                ABOUT RESILIENT
              </motion.h2>

              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="space-y-8 text-xl text-gray-300 leading-relaxed"
              >
                <p>
                  RESILIENT is more than streetwear - it's a mindset. Born from the belief that true style comes from within, we create pieces that empower you to transcend the ordinary and embrace your authentic self.
                </p>
                <p>
                  Every garment is crafted with meticulous attention to detail, using premium materials and innovative design. We don't follow trends; we set them.
                </p>
                <p>
                  Our mission is to provide you with clothing that not only looks exceptional but feels exceptional. From the fabric to the fit, every element is designed to elevate your everyday.
                </p>

                <div className="grid grid-cols-3 gap-8 pt-12">
                  <div>
                    <h3 className="text-4xl font-black mb-2">100%</h3>
                    <p className="text-sm text-gray-400">PREMIUM MATERIALS</p>
                  </div>
                  <div>
                    <h3 className="text-4xl font-black mb-2">2025</h3>
                    <p className="text-sm text-gray-400">ESTABLISHED</p>
                  </div>
                  <div>
                    <h3 className="text-4xl font-black mb-2">INF</h3>
                    <p className="text-sm text-gray-400">POSSIBILITIES</p>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.section>
        )}

        {currentView === 'faq' && (
          <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading...</div>}>
            <FaqPage />
          </Suspense>
        )}

        {currentView === 'shipping' && (
          <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading...</div>}>
            <ShippingInfoPage />
          </Suspense>
        )}

        {currentView === 'returns' && (
          <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading...</div>}>
            <ReturnsInfoPage />
          </Suspense>
        )}

        {/* Product Detail Page */}
        {currentView === 'product-detail' && selectedProduct && (
          <ProductPage
            onAddToCart={addToCart}
            cartCount={cart.length}
            onOpenCart={() => setShowCart(true)}
            initialProduct={selectedProduct}
            user={user}
            token={token}
          />
        )}

        {/* Wishlist Page */}
        {currentView === 'wishlist' && (
          <WishlistPage
            token={token}
          onBack={() => navigate('/')}
          onAddToCart={addToCart}
          onViewProduct={(id) => {
              const product = publicApiProductsWithSeo.find(p => p.id === id)
              if (product) {
                setSelectedProduct(product)
                navigate(`/product/${product.id}`)
                setCurrentView('product-detail')
              }
            }}
          />
        )}

        {/* 404 Not Found Page */}
        {currentView === 'notfound' && (
          <NotFoundPage
            onGoHome={() => navigate('/')}
            onGoBack={() => window.history.back()}
          />
        )}

        {/* Reset Password Page */}
        {currentView === 'reset-password' && (
          <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading...</div>}>
            <ResetPasswordPage />
          </Suspense>
        )}

        {/* Privacy Policy Page */}
        {currentView === 'privacy' && (
          <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading...</div>}>
            <PrivacyPolicyPage />
          </Suspense>
        )}

        {/* Terms of Service Page */}
        {currentView === 'terms' && (
          <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Loading...</div>}>
            <TermsPage />
          </Suspense>
        )}

        {/* Cart Drawer */}
        <AnimatePresence>
          {showCart && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 bg-black/80"
                onClick={() => setShowCart(false)}
              />
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md bg-zinc-900 p-8 overflow-y-auto text-white"
              >
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-2xl font-black text-white">CART</h2>
                  <button
                    onClick={() => setShowCart(false)}
                    className="text-2xl text-zinc-400 transition-colors hover:text-white"
                  >
                    x
                  </button>
                </div>

                {cart.length === 0 ? (
                  <p className="text-gray-400">Your cart is empty</p>
                ) : (
                  <>
                    <div className="space-y-4 mb-8">
                      {cart.map((item) => (
                        <motion.div
                          key={item.cartId}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          className="flex gap-4"
                        >
                          <img
                            src={item.images[0]}
                            alt={item.name}
                            className="w-20 h-20 object-cover"
                          />
                          <div className="flex-1">
                            <h3 className="font-bold text-white">{item.name}</h3>
                            {(item.selectedColor || item.selectedSize) && (
                              <p className="text-sm text-zinc-400">
                                {item.selectedColor}{item.selectedColor && item.selectedSize ? ' / ' : ''}{item.selectedSize}
                              </p>
                            )}
                            <p className="text-zinc-300">${item.price}</p>
                          </div>
                          <button
                            onClick={() => removeFromCart(item.cartId)}
                            className="text-zinc-400 transition-colors hover:text-white"
                          >
                            x
                          </button>
                        </motion.div>
                      ))}
                    </div>

                    <div className="border-t border-zinc-800 pt-4">
                      {/* Subtotal */}
                      <div className="mb-2 flex justify-between text-lg text-zinc-100">
                        <span className="text-zinc-300">Subtotal</span>
                        <span>${cartTotal.toFixed(2)}</span>
                      </div>

                      {/* Applied Discount */}
                      {appliedDiscount && (
                        <div className="flex justify-between text-lg mb-2 text-green-400">
                          <span className="flex items-center gap-2">
                            <span>{appliedDiscount.appliesTo === 'shipping' ? 'Shipping' : 'Discount'} ({appliedDiscount.code})</span>
                            <button
                              onClick={() => setAppliedDiscount(null)}
                              className="text-xs text-red-400 hover:text-red-300"
                            >
                              x Remove
                            </button>
                          </span>
                          <span>
                            {appliedDiscount.appliesTo === 'shipping'
                              ? (selectedShippingRate
                                ? `-${(shippingDiscountAmountCents / 100).toFixed(2)}`
                                : appliedDiscount.description)
                              : `-${(appliedDiscount.discountAmount / 100).toFixed(2)}`}
                          </span>
                        </div>
                      )}

                      <div className="mb-2 flex justify-between text-lg text-zinc-100">
                        <span className="text-zinc-300">Shipping</span>
                        <span className={selectedShippingRate ? 'text-zinc-100' : 'text-zinc-400'}>
                          {selectedShippingRate ? `$${shippingTotal.toFixed(2)}` : 'Select a rate'}
                        </span>
                      </div>

                      {/* Final Total */}
                      <div className="mb-4 flex justify-between text-xl font-bold text-white">
                        <span>TOTAL</span>
                        <span>${checkoutTotal.toFixed(2)}</span>
                      </div>

                      {/* Promo Code Input */}
                      <div className="mb-4">
                        <label className="mb-2 block text-sm text-zinc-300">Promo Code</label>
                        <div className="flex gap-2">
                          <input
                            id="promo-code-input"
                            type="text"
                            placeholder="Enter code"
                            disabled={!!appliedDiscount}
                            className={`flex-1 rounded border bg-zinc-800 px-3 py-2 text-sm uppercase text-white placeholder-zinc-500 focus:outline-none ${appliedDiscount ? 'border-green-500 text-zinc-300' : 'border-zinc-700 focus:border-white'}`}
                            value={appliedDiscount?.code || promoCodeInput}
                            onChange={(event) => {
                              setPromoCodeInput(event.target.value.toUpperCase())
                              setPromoError('')
                            }}
                          />
                          <button
                            onClick={async () => {
                              if (appliedDiscount) {
                                setAppliedDiscount(null)
                                setPromoCodeInput('')
                                setPromoError('')
                                return
                              }
                              const code = promoCodeInput.trim()
                              if (!code) return
                              try {
                                const discount = await validatePromoCode(code)
                                setAppliedDiscount(discount)
                                setPromoCodeInput(discount.code)
                                setPromoError('')
                              } catch (err: any) {
                                const input = document.getElementById('promo-code-input') as HTMLInputElement
                                input?.classList.add('border-red-500')
                                setTimeout(() => input?.classList.remove('border-red-500'), 2000)
                                setPromoError(err.response?.data?.error || 'Invalid code')
                              }
                            }}
                            className={`px-4 py-2 text-sm font-bold ${appliedDiscount ? 'bg-red-600 hover:bg-red-500' : 'bg-zinc-700 hover:bg-zinc-600'} text-white`}
                          >
                            {appliedDiscount ? 'Remove' : 'Apply'}
                          </button>
                        </div>
                        {appliedDiscount?.description && (
                          <p className="mt-2 text-xs text-green-400">
                            {appliedDiscount.description}
                            {typeof appliedDiscount.discountedQuantity === 'number' && appliedDiscount.discountedQuantity > 0
                              ? ` (${appliedDiscount.discountedQuantity} discounted item${appliedDiscount.discountedQuantity === 1 ? '' : 's'})`
                              : ''}
                          </p>
                        )}
                        {promoError && <p className="mt-2 text-xs text-red-400">{promoError}</p>}
                      </div>

                      <div className="mb-4 bg-zinc-950 border border-zinc-800 rounded-lg p-4 space-y-4">
                        <div>
                          <label className="mb-3 block text-sm text-zinc-300">Contact</label>
                          {user ? (
                            <div className="rounded-lg border border-zinc-800 bg-zinc-800 px-3 py-2">
                              <div className="text-xs uppercase tracking-[0.2em] text-zinc-500">Signed In Email</div>
                              <div className="mt-1 text-sm text-white break-all">{user.email}</div>
                            </div>
                          ) : (
                            <input
                              type="email"
                              value={guestCheckoutEmail}
                              onChange={(event) => setGuestCheckoutEmail(event.target.value)}
                              placeholder="Email address"
                              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-white"
                            />
                          )}
                          <p className="mt-2 text-xs text-zinc-400">
                            {user
                              ? 'We use your account email for receipts and order updates.'
                              : 'Guest checkout requires an email for receipts and order updates.'}
                          </p>
                        </div>
                      </div>

                      {/* Custom Note Input */}
                      <div className="mb-4">
                        <label className="mb-2 block text-sm text-zinc-300">Order Note (optional)</label>
                        <textarea
                          id="checkout-note"
                          placeholder="Add delivery instructions or an order note..."
                          className="w-full bg-zinc-800 border border-zinc-700 rounded-lg p-3 text-white placeholder-gray-500 resize-none focus:outline-none focus:border-white transition-colors"
                          rows={3}
                          maxLength={500}
                        />
                        <p className="mt-2 text-xs text-zinc-400">
                          This is prefilled into the secure checkout note field.
                        </p>
                      </div>

                      <div className="mb-4 bg-zinc-950 border border-zinc-800 rounded-lg p-4 space-y-4">
                        <div>
                          <label className="mb-2 block text-sm text-zinc-300">Shipping destination</label>
                          <input
                            list="shipping-country-options"
                            value={shippingCountry}
                            onChange={(event) => setShippingCountry(event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))}
                            placeholder="US"
                            maxLength={2}
                            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white uppercase tracking-[0.2em] focus:outline-none focus:border-white"
                          />
                          <datalist id="shipping-country-options">
                            {shippingCountryOptions.map((option) => (
                              <option key={option.code} value={option.code}>{option.label}</option>
                            ))}
                          </datalist>
                          <p className="mt-2 text-xs text-zinc-400">
                            Use a 2-letter country code to load rates. Stripe will collect the full delivery address once at secure checkout. {shippingCountryLabel ? `Selected: ${shippingCountryLabel}.` : 'Examples: US, CA, GB.'}
                          </p>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="block text-sm text-zinc-300">Shipping options</label>
                            {shippingLoading && <span className="text-xs text-zinc-400">Loading...</span>}
                          </div>
                          <div className="space-y-2">
                            {shippingRates.map((rate) => {
                              const isSelected = rate.id === selectedShippingRateId
                              return (
                                <button
                                  key={rate.id}
                                  type="button"
                                  onClick={() => setSelectedShippingRateId(rate.id)}
                                  className={`w-full text-left rounded-lg border px-3 py-3 transition-colors ${isSelected ? 'border-white bg-zinc-800' : 'border-zinc-800 hover:border-zinc-700'}`}
                                >
                                  <div className="flex items-center justify-between gap-4">
                                    <div>
                                      <div className="font-medium text-white">{rate.displayName}</div>
                                      {(rate.minDays || rate.maxDays) && (
                                        <div className="text-xs text-zinc-400">
                                          {rate.minDays && rate.maxDays
                                            ? `${rate.minDays}-${rate.maxDays} business days`
                                            : rate.minDays
                                              ? `From ${rate.minDays} business days`
                                              : `Up to ${rate.maxDays} business days`}
                                        </div>
                                      )}
                                    </div>
                                    <div className="font-bold text-white">${(rate.priceCents / 100).toFixed(2)}</div>
                                  </div>
                                </button>
                              )
                            })}
                            {!shippingLoading && shippingRates.length === 0 && (
                              <div className="rounded-lg border border-zinc-800 px-3 py-3 text-sm text-zinc-400">
                                No shipping options loaded yet.
                              </div>
                            )}
                          </div>
                          {shippingError && <p className="mt-2 text-sm text-red-400">{shippingError}</p>}
                        </div>
                      </div>

                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        disabled={shippingLoading || !selectedShippingRateId || !isCheckoutEmailValid}
                        onClick={async () => {
                          try {
                            // Get custom note from textarea
                            const noteEl = document.getElementById('checkout-note') as HTMLTextAreaElement
                            const customerNote = noteEl?.value?.trim() || undefined

                            const items = buildGroupedCartItems(cart)
                            const discountCode = appliedDiscount?.code || undefined

                            // Track checkout start
                            trackEvent('checkout_start', {
                              metadata: {
                                cartValue: items.reduce((sum, item) => sum + (item.price * item.quantity), 0),
                                itemCount: items.reduce((sum, item) => sum + item.quantity, 0)
                              }
                            })

                            const res = await axios.post(`${API_URL}/checkout/create-session`, {
                              items,
                              customerEmail: checkoutEmail || undefined,
                              customerNote,
                              discountCode,
                              shippingRateId: selectedShippingRateId,
                              shippingCountry,
                            })
                            if (res.data?.success && res.data.data.url) {
                              window.location.href = res.data.data.url
                            } else {
                              alert(res.data?.error || 'Checkout failed')
                            }
                          } catch (e: any) {
                            console.error('Stripe checkout failed', e)
                            alert(e.response?.data?.error || 'Checkout failed. Please try again.')
                          }
                        }}
                        className="w-full bg-white text-black py-4 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {shippingLoading
                          ? 'LOADING SHIPPING...'
                          : !isCheckoutEmailValid
                            ? 'ENTER EMAIL'
                            : selectedShippingRateId
                              ? 'CHECKOUT'
                              : 'SELECT SHIPPING'}
                      </motion.button>
                    </div>
                  </>
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>
        {/* Footer */}
        {currentView !== 'vintage-tees' && (
        <footer className="border-t border-zinc-800 py-12 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
              <div>
                <h3 className="text-2xl font-black mb-4">{brandName}</h3>
                <p className="text-sm text-gray-400">Premium streetwear for the bold</p>
              </div>
              <div>
                <h4 className="font-bold mb-4">SHOP</h4>
                <ul className="space-y-2 text-sm text-gray-400">
                  {categories.filter(c => c !== 'ALL').map(cat => (
                    <li key={cat}>
                      <button onClick={() => navigateTo('products', { category: cat })} className="hover:text-white transition-colors">
                        {cat}
                      </button>
                    </li>
                  ))}
                  <li>
                    <button onClick={() => { navigate('/track') }} className="hover:text-white transition-colors">Track Order</button>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="font-bold mb-4">HELP</h4>
                <ul className="space-y-2 text-sm text-gray-400">
                  <li><button onClick={() => { navigate('/about'); setCurrentView('about') }} className="hover:text-white transition-colors">About Us</button></li>
                  <li><button onClick={() => { navigate('/faq'); setCurrentView('faq') }} className="hover:text-white transition-colors">FAQ</button></li>
                  <li><button onClick={() => { navigate('/shipping'); setCurrentView('shipping') }} className="hover:text-white transition-colors">Shipping</button></li>
                  <li><button onClick={() => { navigate('/returns'); setCurrentView('returns') }} className="hover:text-white transition-colors">Returns</button></li>
                  <li><button onClick={() => setShowContactModal(true)} className="hover:text-white transition-colors">Contact</button></li>
                  <li><a href={footerLinks?.designServicesUrl || '/creative-services'} className="hover:text-white transition-colors">{footerLinks?.designServicesLabel || 'Web & Graphic Design'}</a></li>
                  <li><button onClick={() => { navigate('/privacy'); setCurrentView('privacy'); }} className="hover:text-white transition-colors">Privacy Policy</button></li>
                  <li><button onClick={() => { navigate('/terms'); setCurrentView('terms'); }} className="hover:text-white transition-colors">Terms of Service</button></li>
                </ul>
              </div>
              <div>
                <h4 className="font-bold mb-4">FOLLOW US</h4>
                <ul className="space-y-2 text-sm text-gray-400">
                  <li>
                    <a
                      href={footerLinks?.instagramUrl && !String(footerLinks.instagramUrl).includes('rslnt_clothing') ? footerLinks.instagramUrl : 'https://www.instagram.com/stayrslnt_/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white transition-colors"
                    >
                      {footerLinks?.instagramLabel || 'stayrslnt_'}
                    </a>
                  </li>
                  <li>{footerLinks?.ownerUrl ? (
                    <a href={footerLinks.ownerUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Owner</a>
                  ) : (
                    <a href="https://instagram.com/suaves_studio8" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Owner</a>
                  )}</li>
                  <li>{footerLinks?.emailAddress ? (
                    <a href={`mailto:${footerLinks.emailAddress}`} className="hover:text-white transition-colors">Email</a>
                  ) : (
                    <a href="mailto:orders@resilientclothing.com" className="hover:text-white transition-colors">Email</a>
                  )}</li>
                </ul>
              </div>
              <div>
                <NewsletterSignup variant="footer" />
              </div>
            </div>
            <div className="border-t border-zinc-800 pt-8 text-center text-sm text-gray-400">
              <p>(c) 2025 RESILIENT. All rights reserved.</p>
            </div>
          </div>
        </footer>
        )}

        {/* Auth Modals */}
        <LoginModal
          isOpen={showLoginModal}
          onClose={() => setShowLoginModal(false)}
          onLoginSuccess={handleLoginSuccess}
          onSwitchToRegister={() => {
            setShowLoginModal(false)
            setShowRegisterModal(true)
          }}
          onForgotPassword={() => {
            setShowLoginModal(false)
            setShowForgotPasswordModal(true)
          }}
        />
        <RegisterModal
          isOpen={showRegisterModal}
          onClose={() => setShowRegisterModal(false)}
          onRegisterSuccess={handleLoginSuccess}
          onSwitchToLogin={() => {
            setShowRegisterModal(false)
            setShowLoginModal(true)
          }}
        />
        <ForgotPasswordModal
          isOpen={showForgotPasswordModal}
          onClose={() => setShowForgotPasswordModal(false)}
        />
        <ContactModal isOpen={showContactModal} onClose={() => setShowContactModal(false)} toEmail={footerLinks?.emailAddress || 'lopezae93@gmail.com'} />
        <CookieConsent />
      </>

    </div>
  )
}

export default App
