import axios from 'axios'
import { API_BASE } from '../config'
import { clearCache } from '../utils/apiCache'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const COOKIE_CONSENT_KEY = 'cookie-consent'
const SESSION_HINT_KEY = 'rslnt_session_hint'

let csrfTokenCache: string | null = null
let csrfRequest: Promise<string | null> | null = null
let refreshRequest: Promise<void> | null = null

function isApiRequest(url?: string) {
  return Boolean(url && url.startsWith(API_BASE))
}

function shouldSkipCsrf(url?: string) {
  return Boolean(url?.includes('/auth/csrf'))
}

function clearSessionHints() {
  csrfTokenCache = null
  csrfRequest = null
  try {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    localStorage.removeItem('admin_user')
    localStorage.removeItem(SESSION_HINT_KEY)
  } catch {}
  clearCache()
}

async function fetchCsrfToken() {
  if (csrfRequest) {
    return csrfRequest
  }

  csrfRequest = axios.get(`${API_BASE}/auth/csrf`, {
    withCredentials: true,
    headers: {
      'X-Skip-Refresh': 'true',
    },
  }).then((response) => {
    const token = response.data?.data?.csrfToken || null
    csrfTokenCache = token
    return token
  }).catch(() => {
    csrfTokenCache = null
    return null
  }).finally(() => {
    csrfRequest = null
  })

  return csrfRequest
}

async function refreshSession() {
  if (refreshRequest) {
    return refreshRequest
  }

  refreshRequest = axios.post(`${API_BASE}/auth/refresh`, {}, {
    withCredentials: true,
    headers: {
      'X-Skip-Refresh': 'true',
    },
  }).then(async () => {
    await fetchCsrfToken()
  }).catch((error) => {
    clearSessionHints()
    throw error
  }).finally(() => {
    refreshRequest = null
  })

  return refreshRequest
}

export async function confirmAuthenticatedUser() {
  try {
    const response = await axios.get(`${API_BASE}/auth/me`, {
      withCredentials: true,
      headers: {
        'X-Skip-Refresh': 'true',
      },
    })

    if (!response.data?.success || !response.data?.data) {
      throw new Error('Session could not be confirmed.')
    }

    return response.data.data
  } catch {
    throw new Error('Session could not be confirmed.')
  }
}

axios.defaults.withCredentials = true

axios.interceptors.request.use(async (config) => {
  if (!isApiRequest(config.url)) {
    return config
  }

  const method = (config.method || 'get').toUpperCase()
  if (!SAFE_METHODS.has(method) && !shouldSkipCsrf(config.url)) {
    const csrfToken = csrfTokenCache || await fetchCsrfToken()
    if (csrfToken) {
      const headers = (config.headers || {}) as Record<string, string>
      headers['X-CSRF-Token'] = csrfToken
      config.headers = headers as any
    }
  }

  return config
})

axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = (error.config || {}) as any
    const status = error.response?.status
    const apiError = error.response?.data?.error
    const skipRefresh = originalRequest.headers?.['X-Skip-Refresh']
    const isRefreshRoute = typeof originalRequest.url === 'string' && originalRequest.url.includes('/auth/refresh')
    const isLoginRoute = typeof originalRequest.url === 'string' && (
      originalRequest.url.includes('/auth/login')
      || originalRequest.url.includes('/auth/register')
      || originalRequest.url.includes('/auth/2fa/validate')
    )

    if (
      status === 403
      && apiError === 'Invalid CSRF token'
      && isApiRequest(originalRequest.url)
      && !originalRequest._csrfRetry
      && !skipRefresh
      && !shouldSkipCsrf(originalRequest.url)
    ) {
      try {
        originalRequest._csrfRetry = true
        csrfTokenCache = null
        await fetchCsrfToken()
        return axios(originalRequest)
      } catch {
        return Promise.reject(error)
      }
    }

    if (
      status === 401
      && isApiRequest(originalRequest.url)
      && !originalRequest._retry
      && !skipRefresh
      && !isRefreshRoute
      && !isLoginRoute
    ) {
      try {
        originalRequest._retry = true
        await refreshSession()
        return axios(originalRequest)
      } catch (refreshError) {
        clearSessionHints()
        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  }
)

export { COOKIE_CONSENT_KEY, SESSION_HINT_KEY, clearSessionHints, fetchCsrfToken }
