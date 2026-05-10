import { API_BASE, SITE_BASE } from './config'
import { getDefaultGraphicsPortfolioContent, normalizeGraphicsPortfolioContent } from './graphicsPortfolio'
import { normalizeShopSegmentsContent } from './shopSegments'
import type {
  ApiEnvelope,
  AuthSession,
  CartItem,
  CheckoutShippingAddress,
  CheckoutSummary,
  CreativeDepositPayload,
  CreativeReferenceUpload,
  DiscountValidation,
  GraphicsPortfolioContent,
  HeroContent,
  HomeGridContent,
  LoginResponse,
  Order,
  Product,
  ProductReviewSummary,
  ProductVariant,
  ReturnRequest,
  ShopSegmentsContent,
  ShippingRate,
  StockNotificationResult,
  SupportChatThreadDetail,
  SupportChatThreadSummary,
  User,
  WishlistItem,
} from './types'

type RequestOptions = RequestInit & {
  accessToken?: string | null
}

async function parseJson<T>(response: Response): Promise<ApiEnvelope<T>> {
  const text = await response.text()
  if (!text) {
    return { success: response.ok, data: undefined as T }
  }
  return JSON.parse(text) as ApiEnvelope<T>
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers)
  const isFormDataBody = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (!isFormDataBody) {
    headers.set('Content-Type', headers.get('Content-Type') || 'application/json')
  }
  if (options.accessToken) {
    headers.set('Authorization', `Bearer ${options.accessToken}`)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })
  const payload = await parseJson<T>(response)

  if (!response.ok || !payload.success) {
    const error = new Error(payload.error || 'Request failed')
    ;(error as Error & { status?: number }).status = response.status
    throw error
  }

  return payload.data
}

async function apiAction(path: string, options: RequestOptions = {}) {
  const headers = new Headers(options.headers)
  const isFormDataBody = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (!isFormDataBody) {
    headers.set('Content-Type', headers.get('Content-Type') || 'application/json')
  }
  if (options.accessToken) {
    headers.set('Authorization', `Bearer ${options.accessToken}`)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })
  const payload = await parseJson<undefined>(response) as ApiEnvelope<undefined> & {
    message?: string
    alreadySubscribed?: boolean
  }

  if (!response.ok || !payload.success) {
    const error = new Error(payload.error || 'Request failed')
    ;(error as Error & { status?: number }).status = response.status
    throw error
  }

  return {
    message: payload.message || 'Success',
    alreadySubscribed: payload.alreadySubscribed,
  }
}

async function fetchJsonContent<T>(key: string): Promise<T | null> {
  try {
    const content = await apiRequest<{ key: string; value: string; type: string }>(`/content/${key}`)
    if (!content?.value) {
      return null
    }
    return JSON.parse(content.value) as T
  } catch {
    return null
  }
}

async function fetchTextContent(key: string): Promise<string | null> {
  try {
    const content = await apiRequest<{ key: string; value: string; type: string }>(`/content/${key}`)
    if (typeof content?.value !== 'string') {
      return null
    }
    return content.value
  } catch {
    return null
  }
}

type ReviewsApiPayload = {
  reviews?: Array<{
    id: string
    rating: number
    comment?: string | null
    authorName: string
    createdAt: string
  }>
  averageRating?: string | null
  totalReviews?: number
}

export const api = {
  fetchPasswordGate: () =>
    apiRequest<{ enabled: boolean; source: 'default' | 'database'; updatedAt: string | null; updatedBy: string | null }>(
      '/site-settings/password-gate',
    ),
  fetchHero: () => apiRequest<HeroContent>('/hero'),
  fetchHomeGrid: async (): Promise<HomeGridContent | null> => fetchJsonContent<HomeGridContent>('home_grid'),
  fetchHomeBanner: async () => {
    const value = await fetchTextContent('mobile_home_banner')
    return value?.trim() || 'DISCOVER THE NEXT RESILIENT DROP - NEW ARRIVALS, CORE ESSENTIALS, AND FRESH RELEASES'
  },
  fetchProducts: () => apiRequest<Product[]>('/products'),
  fetchShopSegments: async (products: Product[]): Promise<ShopSegmentsContent> => {
    const parsed = await fetchJsonContent<ShopSegmentsContent>('mobile_shop_segments')
    return normalizeShopSegmentsContent(parsed, products)
  },
  fetchProduct: (id: string) => apiRequest<Product>(`/products/${id}`),
  fetchProductVariants: (id: string) => apiRequest<ProductVariant[]>(`/products/${id}/variants`),
  fetchReviews: async (productId: string): Promise<ProductReviewSummary> => {
    const payload = await apiRequest<ReviewsApiPayload>(`/reviews/${productId}`)
    const reviews = Array.isArray(payload?.reviews)
      ? payload.reviews.map((review) => ({
        id: review.id,
        rating: Number(review.rating),
        title: null,
        content: review.comment || null,
        reviewerName: review.authorName,
        createdAt: review.createdAt,
      }))
      : []

    return {
      reviews,
      averageRating: payload?.averageRating ? Number(payload.averageRating) : null,
      totalReviews: payload?.totalReviews || 0,
    }
  },
  fetchWishlist: (accessToken: string) => apiRequest<WishlistItem[]>('/wishlist', { accessToken }),
  addWishlist: (accessToken: string, productId: string) => apiRequest<{ message: string }>(`/wishlist/${productId}`, {
    method: 'POST',
    body: JSON.stringify({}),
    accessToken,
  }),
  removeWishlist: (accessToken: string, productId: string) => apiRequest<{ message: string }>(`/wishlist/${productId}`, {
    method: 'DELETE',
    accessToken,
  }),
  fetchOrders: (accessToken: string) => apiRequest<Order[]>('/orders', { accessToken }),
  fetchOrder: (accessToken: string, orderId: string) => apiRequest<Order>(`/orders/${orderId}`, { accessToken }),
  fetchOrderBySession: (sessionId: string) => apiRequest<Order>(`/checkout/order/${sessionId}`),
  trackOrder: (lookup: string) => apiRequest<Order>(`/orders/track/${lookup}`),
  fetchReturns: (accessToken: string) => apiRequest<ReturnRequest[]>('/returns', { accessToken }),
  submitReturn: (accessToken: string, payload: { orderId: string; reason: string; notes?: string }) =>
    apiRequest<{ id: string; orderId: string; status: string }>('/returns', {
      method: 'POST',
      body: JSON.stringify(payload),
      accessToken,
    }),
  fetchShippingRates: () => apiRequest<ShippingRate[]>('/shipping/rates'),
  fetchShippingQuote: (countryCode: string) => apiRequest<{ rates: ShippingRate[] }>('/shipping/quote', {
    method: 'POST',
    body: JSON.stringify({ countryCode }),
  }),
  validateDiscount: (code: string, orderAmount: number) => apiRequest<DiscountValidation>('/discounts/validate', {
    method: 'POST',
    body: JSON.stringify({ code, orderAmount }),
  }),
  joinWaitlist: (email: string) => apiRequest<{ email: string; addedToNewsletter: boolean }>('/waitlist/join', {
    method: 'POST',
    body: JSON.stringify({ email, source: 'password_gate' }),
  }),
  sendContactRequest: (payload: { email: string; subject: string; message: string }) =>
    apiAction('/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  fetchSupportThreads: (accessToken: string) => apiRequest<SupportChatThreadSummary[]>('/support-chat/threads', { accessToken }),
  fetchSupportThread: (accessToken: string, threadId: string) =>
    apiRequest<SupportChatThreadDetail>(`/support-chat/threads/${threadId}`, { accessToken }),
  createSupportThread: (accessToken: string, payload: { subject?: string; message: string }) =>
    apiRequest<SupportChatThreadDetail>('/support-chat/threads', {
      method: 'POST',
      body: JSON.stringify(payload),
      accessToken,
    }),
  sendSupportThreadMessage: (accessToken: string, threadId: string, message: string) =>
    apiRequest<SupportChatThreadDetail>(`/support-chat/threads/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
      accessToken,
    }),
  closeSupportThread: (accessToken: string, threadId: string) =>
    apiRequest<SupportChatThreadDetail>(`/support-chat/threads/${threadId}/close`, {
      method: 'POST',
      body: JSON.stringify({}),
      accessToken,
    }),
  fetchSupportInbox: (accessToken: string, status: 'open' | 'all' | 'waiting_for_staff' | 'waiting_for_customer' | 'closed' = 'open') =>
    apiRequest<SupportChatThreadSummary[]>(`/support-chat/admin/threads?status=${encodeURIComponent(status)}`, {
      accessToken,
    }),
  fetchSupportInboxThread: (accessToken: string, threadId: string) =>
    apiRequest<SupportChatThreadDetail>(`/support-chat/admin/threads/${threadId}`, { accessToken }),
  claimSupportInboxThread: (accessToken: string, threadId: string) =>
    apiRequest<SupportChatThreadSummary>(`/support-chat/admin/threads/${threadId}/claim`, {
      method: 'POST',
      body: JSON.stringify({}),
      accessToken,
    }),
  sendSupportInboxMessage: (accessToken: string, threadId: string, message: string) =>
    apiRequest<SupportChatThreadDetail>(`/support-chat/admin/threads/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
      accessToken,
    }),
  closeSupportInboxThread: (accessToken: string, threadId: string) =>
    apiRequest<SupportChatThreadDetail>(`/support-chat/admin/threads/${threadId}/close`, {
      method: 'POST',
      body: JSON.stringify({}),
      accessToken,
    }),
  updateHomeBanner: (accessToken: string, value: string) =>
    apiAction('/content/mobile_home_banner', {
      method: 'PUT',
      body: JSON.stringify({
        value,
        type: 'text',
      }),
      accessToken,
    }),
  fetchWaitlistCount: () => apiRequest<{ count: number }>('/waitlist/count'),
  fetchGraphicsPortfolio: async (): Promise<GraphicsPortfolioContent> => {
    const parsed = await fetchJsonContent<GraphicsPortfolioContent>('graphics_portfolio')
    if (!parsed) {
      return getDefaultGraphicsPortfolioContent()
    }
    return normalizeGraphicsPortfolioContent(parsed)
  },
  login: async (email: string, password: string): Promise<LoginResponse> => {
    const payload = await apiRequest<any>('/auth/native/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    if (payload?.tempToken) {
      return {
        requires2FA: true,
        tempToken: payload.tempToken,
        expiresInSeconds: payload.expiresInSeconds,
        message: payload.message,
      }
    }
    return payload as AuthSession
  },
  register: (input: { email: string; password: string; firstName?: string; lastName?: string }) =>
    apiRequest<AuthSession>('/auth/native/register', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  validateTwoFactor: (tempToken: string, code: string) =>
    apiRequest<AuthSession>('/auth/native/2fa/validate', {
      method: 'POST',
      body: JSON.stringify({ tempToken, code }),
    }),
  refresh: (refreshToken: string) =>
    apiRequest<AuthSession>('/auth/native/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),
  logout: async (refreshToken?: string | null) => {
    await apiRequest<{ message: string }>('/auth/native/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    })
  },
  fetchMe: (accessToken: string) => apiRequest<User>('/auth/me', { accessToken }),
  updateProfile: (accessToken: string, payload: Partial<User>) =>
    apiRequest<User>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
      accessToken,
    }),
  changePassword: (accessToken: string, payload: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ message: string }>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify(payload),
      accessToken,
    }),
  requestPasswordReset: (email: string) =>
    apiAction('/password-reset/forgot', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  subscribeToStockNotifications: (payload: { email: string; productId: string; variantId?: string }): Promise<StockNotificationResult> =>
    apiAction('/stock-notifications/subscribe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createCheckoutSession: (
    accessToken: string | null,
    payload: {
      items: CartItem[]
      customerEmail?: string
      customerNote?: string
      shippingRateId: string
      shippingCountry: string
      shippingAddress: CheckoutShippingAddress
      discountCode?: string
      clientContext: {
        channel: 'mobile'
        successRedirectUrl: string
        cancelRedirectUrl: string
      }
    },
  ) => apiRequest<CheckoutSummary>('/checkout/create-session', {
    method: 'POST',
    body: JSON.stringify(payload),
    accessToken,
  }),
  createCreativeDepositSession: (
    payload: CreativeDepositPayload & {
      clientContext: {
        channel: 'mobile'
        successRedirectUrl: string
        cancelRedirectUrl: string
      }
    },
  ) => apiRequest<{ requestId: string; sessionId: string; url: string }>('/service-requests/deposit-session', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  uploadCreativeReference: (draftId: string, asset: { uri: string; fileName?: string | null; mimeType?: string | null }) => {
    const formData = new FormData()
    formData.append('draftId', draftId)
    formData.append('file', {
      uri: asset.uri,
      name: asset.fileName || `reference-${Date.now()}.jpg`,
      type: asset.mimeType || 'image/jpeg',
    } as any)

    return apiRequest<CreativeReferenceUpload>('/service-requests/upload-reference', {
      method: 'POST',
      body: formData,
    })
  },
  deleteCreativeReference: (uploadId: string, draftId: string) =>
    apiRequest<{ success: true }>(`/service-requests/upload-reference/${uploadId}`, {
      method: 'DELETE',
      body: JSON.stringify({ draftId }),
    }),
  siteUrl: SITE_BASE,
}
