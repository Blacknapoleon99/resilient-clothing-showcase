/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_API_URL: string
    readonly VITE_SITE_PASSWORD_ENABLED?: string
    readonly VITE_SITE_PASSWORDS?: string
    readonly VITE_SITE_PASSWORD_LAUNCH_AT?: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}
