import * as Haptics from 'expo-haptics'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { PREVIEW_PASSWORDS, SITE_LAUNCH_AT_MS, STORAGE_KEYS } from '@/lib/config'
import { setInteractionFeedbackMode as applyInteractionFeedbackMode } from '@/lib/feedback'
import {
  getNotificationPermissionPreference,
  getTrackingPermissionPreference,
  requestNotificationPermissionPreference,
  requestTrackingPermissionPreference,
} from '@/lib/permissions'
import { getStoredJson, removeStoredValue, setStoredJson } from '@/lib/storage'
import type {
  AuthSession,
  CartItem,
  InteractionFeedbackMode,
  LoginResponse,
  PermissionPreference,
  PrivacyConsent,
  Product,
  ProductVariant,
  ShopSegmentKey,
  User,
} from '@/lib/types'

type PendingTwoFactor = {
  tempToken: string
  message: string
}

type PasswordGateState = {
  enabled: boolean
  source: 'default' | 'database' | 'fallback'
  updatedAt: string | null
}

type AppContextValue = {
  ready: boolean
  launched: boolean
  previewUnlocked: boolean
  passwordGateState: PasswordGateState
  onboardingCompleted: boolean
  pendingTwoFactor: PendingTwoFactor | null
  session: AuthSession | null
  user: User | null
  cart: CartItem[]
  privacyConsent: PrivacyConsent | null
  notificationPreference: PermissionPreference | null
  trackingPreference: PermissionPreference | null
  preferredShopSegment: ShopSegmentKey
  countryPreference: string
  interactionFeedbackMode: InteractionFeedbackMode
  updateUser: (user: User) => Promise<void>
  unlockPreview: (password: string) => Promise<boolean>
  clearPreviewUnlock: () => Promise<void>
  clearPendingTwoFactor: () => void
  login: (email: string, password: string) => Promise<LoginResponse>
  register: (input: { email: string; password: string; firstName?: string; lastName?: string }) => Promise<void>
  completeTwoFactor: (code: string) => Promise<void>
  logout: () => Promise<void>
  addToCart: (product: Product, variant?: ProductVariant | null, quantity?: number) => Promise<void>
  updateCartQuantity: (key: string, quantity: number) => Promise<void>
  removeFromCart: (key: string) => Promise<void>
  clearCart: () => Promise<void>
  savePrivacyConsent: (input: { analytics: boolean; marketing: boolean }) => Promise<PrivacyConsent>
  refreshNotificationPreference: () => Promise<PermissionPreference>
  requestNotificationPreference: () => Promise<PermissionPreference>
  refreshTrackingPreference: () => Promise<PermissionPreference>
  requestTrackingPreference: () => Promise<PermissionPreference>
  completeOnboarding: () => Promise<void>
  replayOnboarding: () => Promise<void>
  setPreferredShopSegment: (segment: ShopSegmentKey) => Promise<void>
  setCountryPreference: (countryCode: string) => Promise<void>
  setInteractionFeedbackMode: (mode: InteractionFeedbackMode) => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

function getCartKey(item: Pick<CartItem, 'id' | 'variantId'>) {
  return `${item.id}:${item.variantId || 'base'}`
}

function normalizeCountryCode(value?: string | null) {
  const next = value?.trim().toUpperCase() || 'US'
  return next.slice(0, 2)
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [previewUnlocked, setPreviewUnlocked] = useState(false)
  const [passwordGateState, setPasswordGateState] = useState<PasswordGateState>({
    enabled: Date.now() < SITE_LAUNCH_AT_MS,
    source: 'fallback',
    updatedAt: null,
  })
  const [session, setSession] = useState<AuthSession | null>(null)
  const [pendingTwoFactor, setPendingTwoFactor] = useState<PendingTwoFactor | null>(null)
  const [cart, setCart] = useState<CartItem[]>([])
  const [onboardingCompleted, setOnboardingCompleted] = useState(false)
  const [privacyConsent, setPrivacyConsent] = useState<PrivacyConsent | null>(null)
  const [notificationPreference, setNotificationPreference] = useState<PermissionPreference | null>(null)
  const [trackingPreference, setTrackingPreference] = useState<PermissionPreference | null>(null)
  const [preferredShopSegment, setPreferredShopSegmentState] = useState<ShopSegmentKey>('all')
  const [countryPreference, setCountryPreferenceState] = useState('US')
  const [interactionFeedbackMode, setInteractionFeedbackModeState] = useState<InteractionFeedbackMode>('haptics')

  const launched = !passwordGateState.enabled

  useEffect(() => {
    const bootstrap = async () => {
      const [
        storedSession,
        storedCart,
        storedPreview,
        storedPasswordGate,
        storedOnboarding,
        storedPrivacyConsent,
        storedNotificationPreference,
        storedTrackingPreference,
        storedPreferredShopSegment,
        storedCountryPreference,
        storedInteractionFeedbackMode,
      ] = await Promise.all([
        getStoredJson<AuthSession>(STORAGE_KEYS.authSession),
        getStoredJson<CartItem[]>(STORAGE_KEYS.cart),
        getStoredJson<{ unlocked: boolean }>(STORAGE_KEYS.previewUnlock),
        getStoredJson<PasswordGateState>(STORAGE_KEYS.passwordGateState),
        getStoredJson<{ completed: boolean }>(STORAGE_KEYS.onboardingCompleted),
        getStoredJson<PrivacyConsent>(STORAGE_KEYS.privacyConsent),
        getStoredJson<PermissionPreference>(STORAGE_KEYS.notificationPreference),
        getStoredJson<PermissionPreference>(STORAGE_KEYS.trackingPreference),
        getStoredJson<ShopSegmentKey>(STORAGE_KEYS.preferredShopSegment),
        getStoredJson<string>(STORAGE_KEYS.countryPreference),
        getStoredJson<InteractionFeedbackMode>(STORAGE_KEYS.interactionFeedbackMode),
      ])

      if (Array.isArray(storedCart)) {
        setCart(storedCart)
      }
      if (storedPreview?.unlocked) {
        setPreviewUnlocked(true)
      }
      if (typeof storedPasswordGate?.enabled === 'boolean') {
        setPasswordGateState(storedPasswordGate)
      }
      if (storedOnboarding?.completed) {
        setOnboardingCompleted(true)
      }
      if (storedPrivacyConsent?.essential) {
        setPrivacyConsent(storedPrivacyConsent)
      }
      if (storedNotificationPreference) {
        setNotificationPreference(storedNotificationPreference)
      }
      if (storedTrackingPreference) {
        setTrackingPreference(storedTrackingPreference)
      }
      if (storedPreferredShopSegment === 'all' || storedPreferredShopSegment === 'men' || storedPreferredShopSegment === 'women') {
        setPreferredShopSegmentState(storedPreferredShopSegment)
      }
      if (typeof storedCountryPreference === 'string') {
        setCountryPreferenceState(normalizeCountryCode(storedCountryPreference))
      }
      if (storedInteractionFeedbackMode === 'haptics' || storedInteractionFeedbackMode === 'haptics_plus_sound') {
        setInteractionFeedbackModeState(storedInteractionFeedbackMode)
        applyInteractionFeedbackMode(storedInteractionFeedbackMode)
      } else {
        applyInteractionFeedbackMode('haptics')
      }
      if (storedSession?.refreshToken) {
        try {
          const refreshed = await api.refresh(storedSession.refreshToken)
          setSession(refreshed)
          await setStoredJson(STORAGE_KEYS.authSession, refreshed)
        } catch {
          await removeStoredValue(STORAGE_KEYS.authSession)
        }
      }

      try {
        const remoteGate = await api.fetchPasswordGate()
        const nextGateState: PasswordGateState = {
          enabled: remoteGate.enabled,
          source: remoteGate.source,
          updatedAt: remoteGate.updatedAt,
        }
        setPasswordGateState(nextGateState)
        await setStoredJson(STORAGE_KEYS.passwordGateState, nextGateState)
        if (!nextGateState.enabled) {
          await removeStoredValue(STORAGE_KEYS.previewUnlock)
          setPreviewUnlocked(false)
        }
      } catch {
        const fallbackGateState: PasswordGateState = {
          enabled: Date.now() < SITE_LAUNCH_AT_MS,
          source: 'fallback',
          updatedAt: null,
        }
        setPasswordGateState(fallbackGateState)
      }

      setReady(true)
    }

    void bootstrap()
  }, [])

  useEffect(() => {
    if (!ready) return
    void setStoredJson(STORAGE_KEYS.cart, cart)
  }, [cart, ready])

  useEffect(() => {
    if (!ready) return

    void (async () => {
      const [notificationStatus, trackingStatus] = await Promise.all([
        getNotificationPermissionPreference(),
        getTrackingPermissionPreference(),
      ])
      setNotificationPreference(notificationStatus)
      setTrackingPreference(trackingStatus)
      await Promise.all([
        setStoredJson(STORAGE_KEYS.notificationPreference, notificationStatus),
        setStoredJson(STORAGE_KEYS.trackingPreference, trackingStatus),
      ])
    })()
  }, [ready])

  useEffect(() => {
    applyInteractionFeedbackMode(interactionFeedbackMode)
  }, [interactionFeedbackMode])

  const unlockPreview = async (password: string) => {
    const valid = launched || PREVIEW_PASSWORDS.includes(password.trim())
    if (!valid) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      return false
    }

    setPreviewUnlocked(true)
    await setStoredJson(STORAGE_KEYS.previewUnlock, { unlocked: true })
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    return true
  }

  const clearPreviewUnlock = async () => {
    setPreviewUnlocked(false)
    await removeStoredValue(STORAGE_KEYS.previewUnlock)
  }

  const clearPendingTwoFactor = () => {
    setPendingTwoFactor(null)
  }

  const updateUser = async (user: User) => {
    let nextSession: AuthSession | null = null
    setSession((current) => {
      if (!current) return current
      nextSession = { ...current, user }
      return nextSession
    })

    if (nextSession) {
      await setStoredJson(STORAGE_KEYS.authSession, nextSession)
    }
  }

  const applySession = async (nextSession: AuthSession) => {
    setSession(nextSession)
    setPendingTwoFactor(null)
    await setStoredJson(STORAGE_KEYS.authSession, nextSession)
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  }

  const login = async (email: string, password: string) => {
    const result = await api.login(email, password)
    if ('requires2FA' in result && result.requires2FA) {
      setPendingTwoFactor({ tempToken: result.tempToken, message: result.message })
      return result
    }
    await applySession(result)
    return result
  }

  const register = async (input: { email: string; password: string; firstName?: string; lastName?: string }) => {
    const nextSession = await api.register(input)
    await applySession(nextSession)
  }

  const completeTwoFactor = async (code: string) => {
    if (!pendingTwoFactor?.tempToken) {
      throw new Error('Two-factor authentication is not pending.')
    }
    const nextSession = await api.validateTwoFactor(pendingTwoFactor.tempToken, code)
    await applySession(nextSession)
  }

  const logout = async () => {
    try {
      await api.logout(session?.refreshToken)
    } catch {}
    setSession(null)
    setPendingTwoFactor(null)
    await removeStoredValue(STORAGE_KEYS.authSession)
  }

  const addToCart = async (product: Product, variant?: ProductVariant | null, quantity = 1) => {
    const nextItem: CartItem = {
      id: product.id,
      variantId: variant?.id,
      name: product.name,
      price: Number(product.price),
      quantity,
      image: variant?.imageUrl || product.frontImage || product.images?.[0],
      size: variant?.size,
      color: variant?.color,
    }

    setCart((current) => {
      const key = getCartKey(nextItem)
      const existing = current.find((item) => getCartKey(item) === key)
      if (!existing) {
        return [...current, nextItem]
      }
      return current.map((item) => (
        getCartKey(item) === key
          ? { ...item, quantity: item.quantity + quantity }
          : item
      ))
    })
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
  }

  const updateCartQuantity = async (key: string, quantity: number) => {
    setCart((current) => current
      .map((item) => (getCartKey(item) === key ? { ...item, quantity } : item))
      .filter((item) => item.quantity > 0))
  }

  const removeFromCart = async (key: string) => {
    setCart((current) => current.filter((item) => getCartKey(item) !== key))
  }

  const clearCart = async () => {
    setCart([])
  }

  const savePrivacyConsent = async (input: { analytics: boolean; marketing: boolean }) => {
    const nextConsent: PrivacyConsent = {
      essential: true,
      analytics: input.analytics,
      marketing: input.marketing,
      acceptedAt: new Date().toISOString(),
    }
    setPrivacyConsent(nextConsent)
    await setStoredJson(STORAGE_KEYS.privacyConsent, nextConsent)
    return nextConsent
  }

  const refreshNotificationPreference = async () => {
    const nextPreference = await getNotificationPermissionPreference()
    setNotificationPreference(nextPreference)
    await setStoredJson(STORAGE_KEYS.notificationPreference, nextPreference)
    return nextPreference
  }

  const requestNotificationPreference = async () => {
    const nextPreference = await requestNotificationPermissionPreference()
    setNotificationPreference(nextPreference)
    await setStoredJson(STORAGE_KEYS.notificationPreference, nextPreference)
    return nextPreference
  }

  const refreshTrackingPreference = async () => {
    const nextPreference = await getTrackingPermissionPreference()
    setTrackingPreference(nextPreference)
    await setStoredJson(STORAGE_KEYS.trackingPreference, nextPreference)
    return nextPreference
  }

  const requestTrackingPreference = async () => {
    const nextPreference = await requestTrackingPermissionPreference()
    setTrackingPreference(nextPreference)
    await setStoredJson(STORAGE_KEYS.trackingPreference, nextPreference)
    return nextPreference
  }

  const completeOnboarding = async () => {
    setOnboardingCompleted(true)
    await setStoredJson(STORAGE_KEYS.onboardingCompleted, { completed: true })
  }

  const replayOnboarding = async () => {
    setOnboardingCompleted(false)
    await removeStoredValue(STORAGE_KEYS.onboardingCompleted)
  }

  const setPreferredShopSegment = async (segment: ShopSegmentKey) => {
    setPreferredShopSegmentState(segment)
    await setStoredJson(STORAGE_KEYS.preferredShopSegment, segment)
  }

  const setCountryPreference = async (countryCode: string) => {
    const normalized = normalizeCountryCode(countryCode)
    setCountryPreferenceState(normalized)
    await setStoredJson(STORAGE_KEYS.countryPreference, normalized)
  }

  const setInteractionFeedbackMode = async (mode: InteractionFeedbackMode) => {
    setInteractionFeedbackModeState(mode)
    applyInteractionFeedbackMode(mode)
    await setStoredJson(STORAGE_KEYS.interactionFeedbackMode, mode)
  }

  const value = useMemo<AppContextValue>(() => ({
    ready,
    launched,
    previewUnlocked,
    passwordGateState,
    onboardingCompleted,
    pendingTwoFactor,
    session,
    user: session?.user || null,
    cart,
    privacyConsent,
    notificationPreference,
    trackingPreference,
    preferredShopSegment,
    countryPreference,
    interactionFeedbackMode,
    updateUser,
    unlockPreview,
    clearPreviewUnlock,
    clearPendingTwoFactor,
    login,
    register,
    completeTwoFactor,
    logout,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    savePrivacyConsent,
    refreshNotificationPreference,
    requestNotificationPreference,
    refreshTrackingPreference,
    requestTrackingPreference,
    completeOnboarding,
    replayOnboarding,
    setPreferredShopSegment,
    setCountryPreference,
    setInteractionFeedbackMode,
  }), [
    ready,
    launched,
    previewUnlocked,
    passwordGateState,
    onboardingCompleted,
    pendingTwoFactor,
    session,
    cart,
    privacyConsent,
    notificationPreference,
    trackingPreference,
    preferredShopSegment,
    countryPreference,
    interactionFeedbackMode,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useAppState() {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useAppState must be used inside AppProvider')
  }
  return context
}
