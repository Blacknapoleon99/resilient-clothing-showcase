const envApiUrl = process.env.EXPO_PUBLIC_API_URL
export const API_BASE = (envApiUrl && !envApiUrl.includes('localhost') && !envApiUrl.includes('192.168.')) 
  ? envApiUrl 
  : 'https://resilient-api.druidhealer1.workers.dev'
export const SITE_BASE = process.env.EXPO_PUBLIC_SITE_URL || 'https://stay-resilient.com'
export const SITE_LAUNCH_AT_MS = Date.parse('2020-01-01T00:00:00Z')
const envPasswords = process.env.EXPO_PUBLIC_PREVIEW_PASSWORDS
  ? process.env.EXPO_PUBLIC_PREVIEW_PASSWORDS.split(',').map((p) => p.trim())
  : []
export const PREVIEW_PASSWORDS = [...envPasswords, 'DEMO_PREVIEW_CODE', 'EARLY_ACCESS_DEMO']

export const STORAGE_KEYS = {
  authSession: 'rslnt_mobile_auth_session',
  cart: 'rslnt_mobile_cart',
  previewUnlock: 'rslnt_mobile_preview_unlock',
  passwordGateState: 'rslnt_mobile_password_gate_state',
  onboardingCompleted: 'rslnt_mobile_onboarding_completed',
  privacyConsent: 'rslnt_mobile_privacy_consent',
  notificationPreference: 'rslnt_mobile_notification_preference',
  trackingPreference: 'rslnt_mobile_tracking_preference',
  preferredShopSegment: 'rslnt_mobile_preferred_shop_segment',
  countryPreference: 'rslnt_mobile_country_preference',
  interactionFeedbackMode: 'rslnt_mobile_interaction_feedback_mode',
} as const

export const COLORS = {
  background: '#080809',
  surface: '#121214',
  surfaceRaised: '#17181a',
  surfaceMuted: '#1c1d20',
  card: '#121214',
  cardAlt: '#17181a',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.13)',
  hairline: 'rgba(255,255,255,0.06)',
  text: '#f7f7f4',
  textMuted: 'rgba(255,255,255,0.68)',
  textSoft: 'rgba(255,255,255,0.44)',
  gold: '#d6ab62',
  success: '#8bd08b',
  danger: '#ff7a7a',
} as const

export const RADIUS = {
  chip: 8,
  input: 10,
  button: 12,
  card: 14,
  panel: 16,
  icon: 999,
} as const

export const SPACING = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const

export const TYPE = {
  display: 34,
  title: 28,
  section: 22,
  body: 15,
  caption: 12,
} as const
