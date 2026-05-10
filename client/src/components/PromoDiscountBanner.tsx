import { useEffect, useState } from 'react'
import axios from 'axios'
import { API_BASE } from '../config'

type PromoBannerDiscount = {
  id: string
  code: string
  type: string
  description: string
  label: string
}

type PromoBannerPayload = {
  enabled: true
  headline: string
  footerText: string
  backgroundColor: string
  textColor: string
  accentColor: string
  discounts: PromoBannerDiscount[]
}

export default function PromoDiscountBanner() {
  const [banner, setBanner] = useState<PromoBannerPayload | null>(null)

  useEffect(() => {
    let cancelled = false

    async function fetchBanner() {
      try {
        const response = await axios.get(`${API_BASE}/discounts/banner`)
        if (!cancelled && response.data?.success && response.data.data?.discounts?.length) {
          setBanner(response.data.data)
        }
      } catch {
        if (!cancelled) {
          setBanner(null)
        }
      }
    }

    void fetchBanner()

    return () => {
      cancelled = true
    }
  }, [])

  if (!banner) {
    return null
  }

  return (
    <section
      aria-label="Current discount offers"
      className="w-full border-b border-white/20 px-3 py-3 text-center shadow-[0_1px_0_rgba(255,255,255,0.12)]"
      style={{
        backgroundColor: banner.backgroundColor,
        color: banner.textColor,
      }}
    >
      <div className="mx-auto max-w-7xl">
        <p
          className="text-[11px] font-black uppercase leading-tight tracking-[0.22em] sm:text-sm"
          style={{ color: banner.accentColor }}
        >
          {banner.headline}
        </p>
        <div className="mt-1 flex flex-col items-center justify-center gap-x-6 gap-y-1 text-sm font-medium leading-5 sm:flex-row sm:flex-wrap sm:text-base">
          {banner.discounts.map((discount) => (
            <span key={discount.id}>
              <span>{discount.description}</span>
              <span className="px-1 opacity-75">-</span>
              <span>Use Code: </span>
              <strong className="font-black tracking-[0.08em]" style={{ color: banner.accentColor }}>
                {discount.code}
              </strong>
            </span>
          ))}
        </div>
        {banner.footerText && (
          <p className="mt-1 text-xs italic leading-4 opacity-90 sm:text-sm">{banner.footerText}</p>
        )}
      </div>
    </section>
  )
}
