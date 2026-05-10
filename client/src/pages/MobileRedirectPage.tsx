import { useEffect, useMemo, useState } from 'react'

type MobileRedirectPageProps = {
  title: string
  message: string
  ctaLabel: string
  fallbackHref: string
}

function getQueryParam(search: string, key: string) {
  const params = new URLSearchParams(search)
  return params.get(key)?.trim() || ''
}

export default function MobileRedirectPage({
  title,
  message,
  ctaLabel,
  fallbackHref,
}: MobileRedirectPageProps) {
  const [attempted, setAttempted] = useState(false)
  const deepLink = useMemo(() => getQueryParam(window.location.search, 'deep_link'), [])

  useEffect(() => {
    if (!deepLink) {
      setAttempted(true)
      return
    }

    const timer = window.setTimeout(() => {
      setAttempted(true)
      window.location.replace(deepLink)
    }, 250)

    return () => window.clearTimeout(timer)
  }, [deepLink])

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at top, rgba(255,255,255,0.12), rgba(0,0,0,0.96) 40%), #000',
        color: '#fff',
        padding: '32px 20px',
        fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: 28,
          padding: 28,
          background: 'rgba(12,12,12,0.82)',
          boxShadow: '0 24px 80px rgba(0,0,0,0.45)',
          backdropFilter: 'blur(22px)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 52,
            height: 52,
            borderRadius: 16,
            background: 'rgba(255,255,255,0.08)',
            marginBottom: 18,
            fontSize: 18,
            letterSpacing: '0.18em',
            fontWeight: 700,
          }}
        >
          RS
        </div>
        <h1 style={{ margin: 0, fontSize: '2rem', lineHeight: 1.05, letterSpacing: '-0.04em' }}>{title}</h1>
        <p style={{ marginTop: 14, marginBottom: 0, color: 'rgba(255,255,255,0.72)', lineHeight: 1.6 }}>{message}</p>

        <div
          style={{
            marginTop: 24,
            padding: 16,
            borderRadius: 18,
            background: 'rgba(255,255,255,0.05)',
            color: 'rgba(255,255,255,0.68)',
            fontSize: 14,
          }}
        >
          {deepLink ? 'Trying to reopen the RESILIENT app now.' : 'No app redirect was provided. Use the button below to continue in the browser.'}
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 24 }}>
          {deepLink ? (
            <a
              href={deepLink}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: 180,
                padding: '14px 18px',
                borderRadius: 999,
                textDecoration: 'none',
                color: '#000',
                background: '#fff',
                fontWeight: 700,
              }}
            >
              {attempted ? ctaLabel : 'Opening App...'}
            </a>
          ) : null}

          <a
            href={fallbackHref}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: 180,
              padding: '14px 18px',
              borderRadius: 999,
              textDecoration: 'none',
              color: '#fff',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.12)',
              fontWeight: 600,
            }}
          >
            Open Web Fallback
          </a>
        </div>
      </div>
    </div>
  )
}
