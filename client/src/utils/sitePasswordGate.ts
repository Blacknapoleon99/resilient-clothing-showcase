import axios from 'axios'
import { API_BASE } from '../config'
import { SITE_PASSWORD_ENABLED, SITE_PASSWORD_EXPIRY_MS } from '../siteConfig'

export const PASSWORD_GATE_STORAGE_KEY = 'site_auth_timestamp'

export function clearPasswordGateSession() {
  try {
    sessionStorage.removeItem(PASSWORD_GATE_STORAGE_KEY)
    localStorage.removeItem(PASSWORD_GATE_STORAGE_KEY)
  } catch {
    // Ignore storage failures in constrained browsers.
  }
}

export function setPasswordGateSession(rememberMe: boolean) {
  const timestamp = Date.now().toString()
  if (rememberMe) {
    localStorage.setItem(PASSWORD_GATE_STORAGE_KEY, timestamp)
  } else {
    sessionStorage.setItem(PASSWORD_GATE_STORAGE_KEY, timestamp)
  }
}

export function hasValidPasswordGateSession() {
  try {
    const sessionTimestamp = sessionStorage.getItem(PASSWORD_GATE_STORAGE_KEY)
    const localTimestamp = localStorage.getItem(PASSWORD_GATE_STORAGE_KEY)
    const timestamp = sessionTimestamp || localTimestamp

    if (!timestamp) return false

    const authTime = parseInt(timestamp, 10)
    if (!Number.isFinite(authTime)) return false

    return (Date.now() - authTime) < SITE_PASSWORD_EXPIRY_MS
  } catch {
    return false
  }
}

export async function fetchPasswordGateEnabled() {
  try {
    const response = await axios.get(`${API_BASE}/site-settings/password-gate`, {
      headers: {
        'X-Skip-Refresh': 'true',
      },
    })

    if (response.data?.success && typeof response.data?.data?.enabled === 'boolean') {
      return {
        enabled: response.data.data.enabled as boolean,
        source: response.data.data.source || 'database',
      }
    }
  } catch {
    // Fall through to the default build-time state.
  }

  return {
    enabled: SITE_PASSWORD_ENABLED,
    source: 'fallback',
  }
}
