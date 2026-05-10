// API Cache utility - caches API responses in sessionStorage to reduce requests

const CACHE_PREFIX = 'rslnt_cache_'
const DEFAULT_TTL = 5 * 60 * 1000 // 5 minutes

interface CacheEntry<T> {
    data: T
    timestamp: number
    ttl: number
}

export function getCached<T>(key: string): T | null {
    try {
        const raw = sessionStorage.getItem(CACHE_PREFIX + key)
        if (!raw) return null

        const entry: CacheEntry<T> = JSON.parse(raw)
        const age = Date.now() - entry.timestamp

        if (age > entry.ttl) {
            sessionStorage.removeItem(CACHE_PREFIX + key)
            return null
        }

        return entry.data
    } catch {
        return null
    }
}

export function setCache<T>(key: string, data: T, ttlMs = DEFAULT_TTL): void {
    try {
        const entry: CacheEntry<T> = {
            data,
            timestamp: Date.now(),
            ttl: ttlMs
        }
        sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry))
    } catch {
        // Storage full or unavailable
    }
}

export function clearCache(): void {
    try {
        const keys = Object.keys(sessionStorage).filter(k => k.startsWith(CACHE_PREFIX))
        keys.forEach(k => sessionStorage.removeItem(k))
    } catch { }
}

// Cache keys
export const CACHE_KEYS = {
    PRODUCTS: 'products',
    HERO: 'hero',
    CONTENT: 'content',
    HOME_GRID: 'home_grid',
    FOOTER_LINKS: 'footer_links',
    VIDEO_FOOTER: 'video_footer',
} as const
