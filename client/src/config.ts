const DEFAULT_API = 'http://localhost:8787'
const isLocalPreview = import.meta.env.DEV

export const IS_LOCAL_PREVIEW = isLocalPreview

export const API_BASE = isLocalPreview
  ? '/api'
  : (import.meta.env.VITE_API_URL || DEFAULT_API)
