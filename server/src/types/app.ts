export type AppUser = {
  userId: string
  email: string
  role: string
  totpEnabled?: boolean
}

export type AppBindings = {
  DB: D1Database
  JWT_SECRET: string
  CHAT_ENCRYPTION_KEY?: string
  ENVIRONMENT?: string
  FRONTEND_URL: string
  RESEND_API_KEY: string
  IMAGES: R2Bucket
  STRIPE_SECRET_KEY: string
  STRIPE_WEBHOOK_SECRET: string
  API_URL?: string
  STRIPE_TAX_ENABLED?: string
  CHECKOUT_ALLOWED_COUNTRIES?: string
}

export type AppVariables = {
  user: AppUser
}

export type AppEnv = {
  Bindings: AppBindings
  Variables: AppVariables
}
