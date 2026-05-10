import axios from 'axios'
import { API_BASE } from '../config'
import { COOKIE_CONSENT_KEY } from '../lib/http'

const SESSION_KEY = 'rslnt_session_id'
const VISITOR_KEY = 'rslnt_visitor_id'
const SESSION_START_KEY = 'rslnt_session_start'
const HEARTBEAT_INTERVAL = 30000 // 30 seconds

let heartbeatTimer: number | null = null
let sessionEndHandler: (() => void) | null = null
let visibilityHandler: (() => void) | null = null

const hasAnalyticsConsent = () => {
    try {
        return localStorage.getItem(COOKIE_CONSENT_KEY) === 'accepted'
    } catch {
        return false
    }
}

// Generate a random session ID if one doesn't exist
const getSessionId = (): string => {
    let sessionId = sessionStorage.getItem(SESSION_KEY)
    if (!sessionId) {
        sessionId = `sess_${Math.random().toString(36).substring(2, 15)}_${Date.now()}`
        sessionStorage.setItem(SESSION_KEY, sessionId)
        // Track session start
        sessionStorage.setItem(SESSION_START_KEY, Date.now().toString())
    }
    return sessionId
}

// Get or create persistent visitor ID (survives browser close)
const getVisitorId = (): string => {
    let visitorId = localStorage.getItem(VISITOR_KEY)
    if (!visitorId) {
        visitorId = `vis_${Math.random().toString(36).substring(2, 15)}_${Date.now()}`
        localStorage.setItem(VISITOR_KEY, visitorId)
    }
    return visitorId
}

// Get session duration in seconds
const getSessionDuration = (): number => {
    const startTime = sessionStorage.getItem(SESSION_START_KEY)
    if (!startTime) return 0
    return Math.floor((Date.now() - parseInt(startTime)) / 1000)
}

interface ItemMetadata {
    price?: number
    quantity?: number
    name?: string
    [key: string]: any
}

export const trackEvent = async (
    eventType: 'page_view' | 'add_to_cart' | 'checkout_start' | 'checkout_complete' | 'search' | 'product_view' | 'product_stage_background_toggle' | 'session_start' | 'session_end' | 'session_heartbeat',
    data: {
        pagePath?: string
        productId?: string
        referrer?: string
        metadata?: ItemMetadata
    } = {}
) => {
    if (!hasAnalyticsConsent()) {
        return
    }

    try {
        const sessionId = getSessionId()
        const visitorId = getVisitorId()
        const pagePath = data.pagePath || window.location.pathname
        const duration = getSessionDuration()

        await axios.post(`${API_BASE}/analytics/track`, {
            eventType,
            sessionId,
            visitorId,
            pagePath,
            referrer: document.referrer || null,
            productId: data.productId,
            metadata: {
                ...data.metadata,
                sessionDuration: duration,
            },
        })
    } catch (error) {
        console.warn('Analytics tracking failed:', error)
    }
}

// Track when a user views a product page
export const trackProductView = async (productId: string, productName?: string) => {
    await trackEvent('product_view', {
        productId,
        pagePath: `/product/${productId}`,
        metadata: { name: productName }
    })
}

// Track search queries
export const trackSearch = async (query: string, resultsCount: number) => {
    if (!hasAnalyticsConsent()) {
        return
    }

    try {
        const sessionId = getSessionId()
        const visitorId = getVisitorId()

        await axios.post(`${API_BASE}/analytics/search`, {
            query,
            resultsCount,
            sessionId,
            visitorId,
        })
    } catch (error) {
        console.warn('Search tracking failed:', error)
    }
}

// Start session tracking with heartbeat
export const initSessionTracking = () => {
    stopSessionTracking()

    if (!hasAnalyticsConsent()) {
        return
    }

    // Track session start
    trackEvent('session_start')

    // Start heartbeat to keep session alive and track duration
    if (heartbeatTimer) clearInterval(heartbeatTimer)
    heartbeatTimer = window.setInterval(() => {
        trackEvent('session_heartbeat')
    }, HEARTBEAT_INTERVAL)

    // Track session end when user leaves
    sessionEndHandler = () => {
        sendSessionEndBeacon()
        if (heartbeatTimer) {
            clearInterval(heartbeatTimer)
            heartbeatTimer = null
        }
    }

    // Use sendBeacon for reliable tracking on page unload
    window.addEventListener('beforeunload', sessionEndHandler)

    visibilityHandler = () => {
        if (!hasAnalyticsConsent()) {
            return
        }
        if (document.visibilityState !== 'hidden') {
            trackEvent('session_heartbeat')
        }
    }
    document.addEventListener('visibilitychange', visibilityHandler)
}

export const sendSessionEndBeacon = () => {
    if (!hasAnalyticsConsent()) {
        return
    }

    try {
        const sessionId = getSessionId()
        const visitorId = getVisitorId()
        const duration = getSessionDuration()

        // Use sendBeacon for reliable delivery on page close
        const data = JSON.stringify({
            eventType: 'session_end',
            sessionId,
            visitorId,
            pagePath: window.location.pathname,
            metadata: { sessionDuration: duration }
        })
        navigator.sendBeacon(`${API_BASE}/analytics/track`, data)
    } catch {}
}

// Stop session tracking
export const stopSessionTracking = () => {
    if (heartbeatTimer) {
        clearInterval(heartbeatTimer)
        heartbeatTimer = null
    }
    if (sessionEndHandler) {
        window.removeEventListener('beforeunload', sessionEndHandler)
        sessionEndHandler = null
    }
    if (visibilityHandler) {
        document.removeEventListener('visibilitychange', visibilityHandler)
        visibilityHandler = null
    }
}

