import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { API_BASE } from '../config'
import {
  getDefaultGraphicsPortfolioContent,
  normalizeGraphicsPortfolioContent,
  type GraphicsPortfolioAlignment,
  type GraphicsPortfolioContent,
  type GraphicsPortfolioDetailsLayout,
  type GraphicsPortfolioItem,
  type GraphicsPortfolioWidth,
} from '../lib/graphicsPortfolio'

function getGalleryWidthClass(width: GraphicsPortfolioWidth) {
  if (width === 'compact') return 'lg:w-[64%]'
  if (width === 'standard') return 'lg:w-[76%]'
  if (width === 'wide') return 'lg:w-[88%]'
  return 'lg:w-full'
}

function getGalleryAlignmentClass(alignment: GraphicsPortfolioAlignment) {
  if (alignment === 'right') return 'lg:ml-auto'
  if (alignment === 'center') return 'lg:mx-auto'
  return ''
}

function renderPortfolioDetails(item: GraphicsPortfolioItem, detailsLayout: GraphicsPortfolioDetailsLayout) {
  const copyBlock = (
    <div>
      <p className="text-[11px] uppercase tracking-[0.24em] text-zinc-500">{item.client}</p>
      <h2 className="mt-3 text-2xl font-black uppercase tracking-[-0.03em] text-white">
        {item.title}
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-400">
        {item.description}
      </p>
    </div>
  )

  const yearCard = (
    <div className="border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-zinc-400 md:text-right">
      <p className="text-[11px] uppercase tracking-[0.22em] text-zinc-500">Year</p>
      <p className="mt-2 text-base font-semibold text-zinc-200">{item.year}</p>
    </div>
  )

  if (detailsLayout === 'below') {
    return (
      <div className="mt-5 space-y-4">
        <div className="inline-flex items-center gap-3 border border-white/10 bg-white/[0.03] px-4 py-3 text-[11px] uppercase tracking-[0.22em] text-zinc-400">
          <span>{item.client}</span>
          <span className="text-zinc-600">/</span>
          <span>{item.year}</span>
        </div>
        <div>
          <h2 className="text-2xl font-black uppercase tracking-[-0.03em] text-white">
            {item.title}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-zinc-400">
            {item.description}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className={`mt-5 grid gap-4 md:items-start ${detailsLayout === 'side-left' ? 'md:grid-cols-[180px_minmax(0,1fr)]' : 'md:grid-cols-[minmax(0,1fr)_180px]'}`}>
      {detailsLayout === 'side-left' ? (
        <>
          {yearCard}
          {copyBlock}
        </>
      ) : (
        <>
          {copyBlock}
          {yearCard}
        </>
      )}
    </div>
  )
}

export default function GraphicsPortfolioPage() {
  const [content, setContent] = useState<GraphicsPortfolioContent>(getDefaultGraphicsPortfolioContent())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchContent = async () => {
      setLoading(true)
      try {
        const response = await axios.get(`${API_BASE}/content/graphics_portfolio`)
        if (response.data?.success?.valueOf() && response.data?.data?.value) {
          const parsed = JSON.parse(response.data.data.value)
          setContent(normalizeGraphicsPortfolioContent(parsed))
        } else {
          setContent(getDefaultGraphicsPortfolioContent())
        }
      } catch {
        setContent(getDefaultGraphicsPortfolioContent())
      } finally {
        setLoading(false)
      }
    }

    void fetchContent()
  }, [])

  return (
    <div className="min-h-screen bg-black text-white">
      <section className="relative isolate overflow-hidden border-b border-white/10">
        <img
          src={content.heroImageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.18),rgba(0,0,0,0.92))]" />

        <div className="relative mx-auto flex min-h-[82svh] w-full max-w-7xl flex-col justify-between px-6 py-8 md:px-10 lg:px-12">
          <div className="flex items-center justify-between gap-4 text-[11px] uppercase tracking-[0.28em] text-zinc-300">
            <Link to="/" className="transition-colors hover:text-white">Back To Store</Link>
            <span>JPEG Portfolio Edition</span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="max-w-4xl py-16"
          >
            <p className="text-[11px] uppercase tracking-[0.34em] text-zinc-400">{content.badge}</p>
            <h1 className="mt-5 max-w-5xl text-4xl font-black uppercase tracking-[-0.04em] text-white sm:text-5xl lg:text-7xl">
              {content.title}
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-zinc-300 sm:text-lg">
              {content.subtitle}
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link
                to={content.ctaHref}
                className="inline-flex items-center justify-center bg-white px-6 py-3 text-xs font-black uppercase tracking-[0.24em] text-black transition-colors hover:bg-zinc-200"
              >
                {content.ctaLabel}
              </Link>
              <span className="text-[11px] uppercase tracking-[0.28em] text-zinc-500">
                {content.items.length} portfolio spreads
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-14 md:px-10 lg:px-12 lg:py-20">
        <div className="grid gap-14 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16">
          <aside className="lg:sticky lg:top-12 lg:self-start">
            <p className="text-[11px] uppercase tracking-[0.28em] text-zinc-500">Overview</p>
            <p className="mt-5 max-w-sm text-sm leading-7 text-zinc-300">
              {content.intro}
            </p>
            <div className="mt-8 border border-white/10 bg-white/[0.03] p-4 text-sm text-zinc-400">
              <p>This standalone page is seeded from the JPEG export set in the repo.</p>
              <p className="mt-3">You can replace images, reorder the sequence, rewrite captions, and update the hero from the admin dashboard.</p>
            </div>
            {loading && (
              <p className="mt-4 text-xs uppercase tracking-[0.2em] text-zinc-500">Loading saved portfolio...</p>
            )}
          </aside>

          <div className="space-y-12 lg:space-y-16">
            {content.items.map((item, index) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                className={`${getGalleryWidthClass(item.width)} ${getGalleryAlignmentClass(item.alignment)}`}
              >
                <div className="overflow-hidden border border-white/10 bg-zinc-950">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    loading={index < 4 ? 'eager' : 'lazy'}
                    className="block h-auto w-full"
                  />
                </div>
                {renderPortfolioDetails(item, item.detailsLayout)}
              </motion.article>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
