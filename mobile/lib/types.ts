export type ApiEnvelope<T> = {
  success: boolean
  error?: string
  data: T
  details?: unknown
  alreadyJoined?: boolean
  requires2FA?: boolean
}

export type User = {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  role: string
  phone?: string | null
  birthDate?: string | null
  gender?: string | null
  smsOptIn?: boolean
  lastLoginAt?: string | null
  requiresTwoFactorSetup?: boolean
}

export type ShopSegmentKey = 'all' | 'men' | 'women'

export type InteractionFeedbackMode = 'haptics' | 'haptics_plus_sound'

export type PermissionPreference = {
  status: 'granted' | 'denied' | 'undetermined' | 'unavailable'
  canAskAgain: boolean
  expires?: string
  source?: 'system' | 'expo-go'
  updatedAt: string
}

export type PrivacyConsent = {
  essential: true
  analytics: boolean
  marketing: boolean
  acceptedAt: string
}

export type AuthSession = {
  user: User
  accessToken: string
  refreshToken: string
  accessTokenExpiresAt: string
  refreshTokenExpiresAt: string
}

export type LoginResponse =
  | { requires2FA: true; tempToken: string; expiresInSeconds: number; message: string }
  | ({ requires2FA?: false } & AuthSession)

export type Product = {
  id: string
  name: string
  description: string
  price: number
  category: string
  stockQuantity: number
  variantCount: number
  hasVariants: boolean
  images: string[]
  features: string[]
  inStock: boolean
  frontImage?: string | null
  hoverVideo?: string | null
  backImage?: string | null
  createdAt?: string
}

export type ProductVariant = {
  id: string
  productId: string
  color: string
  colorCode?: string | null
  size: string
  sku?: string | null
  stockQuantity: number
  imageUrl?: string | null
}

export type Review = {
  id: string
  rating: number
  title: string | null
  content: string | null
  reviewerName: string
  createdAt: string
}

export type ProductReviewSummary = {
  reviews: Review[]
  averageRating: number | null
  totalReviews: number
}

export type HeroContent = {
  id: string
  title: string
  subtitle: string
  description: string
  ctaText?: string | null
  textColor?: string | null
  backgroundType?: string | null
  backgroundMedia: Array<{ id: string; url: string; type: string }>
  customLogo?: { id: string; url: string; type: string } | null
  transitionInterval?: number
  overlayOpacity?: number
}

export type HomeGridTile = {
  id: string
  type: 'landscape' | 'vertical' | 'video' | 'image' | 'product'
  mediaUrl?: string
  backMediaUrl?: string
  variants?: string[]
  href?: string
  title?: string
  subtitle?: string
  price?: string
  mediaScale?: number
  swapIntervalSec?: number
}

export type HomeGridContent = {
  version: number
  hoverEffect?: string
  textColor?: string
  backdropImageUrl?: string
  backdropMediaUrl?: string
  backdropMediaType?: 'image' | 'video'
  fixed: HomeGridTile[]
  pool: HomeGridTile[]
}

export type ShopSegmentConfig = {
  key: Exclude<ShopSegmentKey, 'all'>
  title: string
  subtitle: string
  imageUrl: string
  productIds: string[]
  categoryFilters?: string[]
}

export type ShopSegmentsContent = {
  men: ShopSegmentConfig
  women: ShopSegmentConfig
}

export type WishlistItem = {
  id: string
  productId: string
  name: string
  price: number
  images: string[]
  inStock: boolean
  addedAt: string
}

export type Order = {
  id: string
  orderNumber: string
  status: string
  paymentStatus: string
  refundedAmount: number
  total: number
  items: Array<{
    id: string
    variantId?: string
    name: string
    quantity: number
    price: number
    image?: string
    size?: string
    color?: string
  }>
  customerEmail?: string | null
  customerName?: string | null
  shippingAddress?: {
    line1?: string | null
    line2?: string | null
    city?: string | null
    state?: string | null
    postal_code?: string | null
    country?: string | null
    name?: string | null
    phone?: string | null
  } | null
  createdAt: string
  updatedAt: string
  shippedAt?: string | null
  deliveredAt?: string | null
  trackingNumber?: string | null
  trackingCarrier?: string | null
  notes?: string | null
}

export type DiscountValidation = {
  code: string
  type: 'percentage' | 'fixed'
  amount: number
  discountAmount: number
  description: string
}

export type ReturnRequest = {
  id: string
  order_id: string
  order_number: string
  email: string
  reason: string
  notes?: string | null
  status: 'pending' | 'approved' | 'rejected' | 'completed'
  admin_notes?: string | null
  created_at: string
  updated_at: string
}

export type SupportChatStatus = 'waiting_for_staff' | 'waiting_for_customer' | 'closed'

export type SupportChatThreadSummary = {
  id: string
  customerUserId: string
  customerEmail: string
  customerName: string | null
  subject: string
  status: SupportChatStatus
  assignedStaffUserId?: string | null
  assignedStaffEmail?: string | null
  closedAt?: string | null
  closedByUserId?: string | null
  transcriptSentAt?: string | null
  lastMessageAt: string
  createdAt: string
  updatedAt: string
}

export type SupportChatMessage = {
  id: string
  senderUserId?: string | null
  senderEmail: string
  senderRole: string
  senderType: 'customer' | 'staff' | 'system'
  senderDisplayName: string
  body: string
  createdAt: string
}

export type SupportChatThreadDetail = {
  thread: SupportChatThreadSummary
  messages: SupportChatMessage[]
  transcriptEmailed?: boolean
}

export type SupportChatInboxCounts = {
  total: number
  waitingForStaff: number
  waitingForCustomer: number
  closed: number
}

export type ShippingRate = {
  id: string
  regionName: string
  displayName: string
  priceCents: number
  minDays?: number | null
  maxDays?: number | null
  countryCodes?: string
}

export type GraphicsPortfolioWidth = 'compact' | 'standard' | 'wide' | 'full'
export type GraphicsPortfolioAlignment = 'left' | 'center' | 'right'
export type GraphicsPortfolioDetailsLayout = 'below' | 'side-left' | 'side-right'

export type GraphicsPortfolioItem = {
  id: string
  imageUrl: string
  title: string
  client: string
  year: string
  description: string
  width: GraphicsPortfolioWidth
  alignment: GraphicsPortfolioAlignment
  detailsLayout: GraphicsPortfolioDetailsLayout
}

export type GraphicsPortfolioContent = {
  badge: string
  title: string
  subtitle: string
  intro: string
  ctaLabel: string
  ctaHref: string
  heroImageUrl: string
  items: GraphicsPortfolioItem[]
}

export type WebPortfolioProject = {
  slug: string
  name: string
  tagline: string
  description: string
  role: string
  scope: string
  outcome: string
  year: string
  category: string
  stack: string[]
  accent: string
  previewType: 'iframe' | 'media'
  previewVariant?: 'editorial' | 'game'
  previewUrl: string
  posterUrl: string
  logoUrl?: string
  gallery?: string[]
  galleryObjectFit?: 'cover' | 'contain'
  facts?: string[]
  liveUrl?: string
  launchLabel?: string
}

export type WebPortfolioProfile = {
  displayName: string
  roleLine: string
  intro: string
  personalStatement: string
  availability: string
  region: string
  cityLine: string
  primaryEmail: string
  secondaryEmail: string
  focusAreas: string[]
  trustNotes: string[]
  profileMetrics: Array<{ label: string; value: string }>
}

export type WebPortfolioContent = {
  catalogUrl: string
  profile: WebPortfolioProfile
  projects: WebPortfolioProject[]
}

export type CartItem = {
  id: string
  variantId?: string
  name: string
  price: number
  quantity: number
  image?: string
  size?: string
  color?: string
}

export type CheckoutShippingAddress = {
  name: string
  phone?: string
  line1: string
  line2?: string
  city: string
  state: string
  postalCode: string
  country: string
}

export type CheckoutSummary = {
  sessionId: string
  url: string
  reservationExpiresAt?: string
}

export type CreativeDepositPayload = {
  draftId: string
  fullName: string
  email: string
  phone: string
  companyName?: string
  websiteUrl?: string
  instagramHandle?: string
  serviceType: 'web_design' | 'graphic_design' | 'web_and_graphic_design' | 'creative_direction'
  depositTier: 'small' | 'medium' | 'large'
  projectTimeline?: string
  projectSummary: string
  deliverables?: string
  inspirationNotes?: string
  additionalNotes?: string
  referenceIds?: string[]
}

export type CreativeReferenceUpload = {
  id: string
  draftId: string
  url: string
  originalName: string
  mimeType: string
  size: number
}

export type StockNotificationResult = {
  message: string
  alreadySubscribed?: boolean
}
