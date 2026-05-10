const DEFAULT_SITE_PASSWORD_ENABLED = 'false'
const DEFAULT_SITE_PASSWORDS = 'DEMO_PREVIEW_CODE,EARLY_ACCESS_DEMO'
const DEFAULT_SITE_PASSWORD_LAUNCH_AT = '2099-01-01T00:00:00Z'
const parsedLaunchAt = Date.parse(import.meta.env.VITE_SITE_PASSWORD_LAUNCH_AT ?? DEFAULT_SITE_PASSWORD_LAUNCH_AT)

export const SITE_PASSWORD_ENABLED = (import.meta.env.VITE_SITE_PASSWORD_ENABLED ?? DEFAULT_SITE_PASSWORD_ENABLED) === 'true'
export const SITE_PASSWORD_LOCAL_PREVIEW_ENABLED = true
export const SITE_PASSWORDS = (import.meta.env.VITE_SITE_PASSWORDS ?? DEFAULT_SITE_PASSWORDS)
    .split(',')
    .map((password) => password.trim())
    .filter(Boolean)

export const SITE_PASSWORD_LAUNCH_AT_MS = Number.isFinite(parsedLaunchAt)
    ? parsedLaunchAt
    : Date.parse(DEFAULT_SITE_PASSWORD_LAUNCH_AT)

export const SITE_PASSWORD_EXPIRY_MS = 6 * 60 * 60 * 1000
