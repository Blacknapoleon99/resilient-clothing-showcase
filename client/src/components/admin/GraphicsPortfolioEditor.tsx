import { useEffect, useState } from 'react'
import axios from 'axios'
import { API_BASE } from '../../config'
import MediaSelector from './MediaSelector'
import {
  getDefaultGraphicsPortfolioContent,
  normalizeGraphicsPortfolioContent,
  type GraphicsPortfolioAlignment,
  type GraphicsPortfolioContent,
  type GraphicsPortfolioDetailsLayout,
  type GraphicsPortfolioItem,
  type GraphicsPortfolioWidth,
} from '../../lib/graphicsPortfolio'

interface Props {
  token: string
}

function createEmptyItem(): GraphicsPortfolioItem {
  return {
    id: `portfolio-item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    imageUrl: '',
    title: 'New Portfolio Spread',
    client: 'RESILIENT Graphics',
    year: '2026',
    description: '',
    width: 'standard',
    alignment: 'left',
    detailsLayout: 'side-right',
  }
}

const WIDTH_OPTIONS: Array<{ value: GraphicsPortfolioWidth; label: string }> = [
  { value: 'compact', label: 'Compact' },
  { value: 'standard', label: 'Standard' },
  { value: 'wide', label: 'Wide' },
  { value: 'full', label: 'Full Width' },
]

const ALIGNMENT_OPTIONS: Array<{ value: GraphicsPortfolioAlignment; label: string }> = [
  { value: 'left', label: 'Align Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Align Right' },
]

const DETAILS_LAYOUT_OPTIONS: Array<{ value: GraphicsPortfolioDetailsLayout; label: string }> = [
  { value: 'side-right', label: 'Details Right' },
  { value: 'side-left', label: 'Details Left' },
  { value: 'below', label: 'Details Below' },
]

export default function GraphicsPortfolioEditor({ token }: Props) {
  const [data, setData] = useState<GraphicsPortfolioContent>(getDefaultGraphicsPortfolioContent())
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [selecting, setSelecting] = useState<{ type: 'hero' } | { type: 'item'; index: number } | null>(null)

  const fetchPortfolio = async () => {
    setLoading(true)
    try {
      const response = await axios.get(`${API_BASE}/content/graphics_portfolio`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.data?.success && response.data?.data?.value) {
        setData(normalizeGraphicsPortfolioContent(JSON.parse(response.data.data.value)))
      } else {
        setData(getDefaultGraphicsPortfolioContent())
      }
    } catch {
      setData(getDefaultGraphicsPortfolioContent())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchPortfolio()
  }, [token])

  const updateItem = (index: number, patch: Partial<GraphicsPortfolioItem>) => {
    setData((current) => {
      const items = [...current.items]
      items[index] = { ...items[index], ...patch }
      return { ...current, items }
    })
  }

  const moveItem = (index: number, direction: -1 | 1) => {
    setData((current) => {
      const nextIndex = index + direction
      if (nextIndex < 0 || nextIndex >= current.items.length) return current
      const items = [...current.items]
      ;[items[index], items[nextIndex]] = [items[nextIndex], items[index]]
      return { ...current, items }
    })
  }

  const duplicateItem = (index: number) => {
    setData((current) => {
      const source = current.items[index]
      if (!source) return current

      const duplicate: GraphicsPortfolioItem = {
        ...source,
        id: `portfolio-item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: `${source.title} Copy`,
      }

      const items = [...current.items]
      items.splice(index + 1, 0, duplicate)
      return { ...current, items }
    })
  }

  const savePortfolio = async () => {
    setSaving(true)
    try {
      const payload = {
        value: JSON.stringify(data),
        type: 'json',
      }

      const response = await axios.put(`${API_BASE}/content/graphics_portfolio`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.data?.success) {
        throw new Error(response.data?.error || 'Failed to save graphics portfolio.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-zinc-900 p-6 border border-zinc-800">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-4xl font-black">Graphics Portfolio</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-400">
            Manage the standalone JPEG portfolio page at <span className="text-white">/graphics-portfolio</span>.
            This editor controls the hero, intro copy, and every portfolio spread shown on that page, including each spread&apos;s width, alignment, and details placement.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setData(getDefaultGraphicsPortfolioContent())}
            className="px-4 py-2 border border-zinc-800 hover:bg-zinc-800"
          >
            Reset To JPEG Seed
          </button>
          <button
            type="button"
            onClick={() => void savePortfolio()}
            disabled={saving}
            className="bg-white text-black px-5 py-2 font-bold hover:bg-gray-200 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Portfolio'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mt-8 text-gray-400">Loading portfolio content...</div>
      ) : (
        <>
          <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2">
                  <span className="block text-sm font-medium">Badge</span>
                  <input
                    value={data.badge}
                    onChange={(event) => setData({ ...data, badge: event.target.value })}
                    className="w-full bg-black border border-zinc-800 px-3 py-2"
                  />
                </label>
                <label className="space-y-2">
                  <span className="block text-sm font-medium">CTA Link</span>
                  <input
                    value={data.ctaHref}
                    onChange={(event) => setData({ ...data, ctaHref: event.target.value })}
                    className="w-full bg-black border border-zinc-800 px-3 py-2"
                    placeholder="/creative-services"
                  />
                </label>
              </div>

              <label className="space-y-2 block">
                <span className="block text-sm font-medium">Title</span>
                <textarea
                  value={data.title}
                  onChange={(event) => setData({ ...data, title: event.target.value })}
                  rows={3}
                  className="w-full bg-black border border-zinc-800 px-3 py-2"
                />
              </label>

              <label className="space-y-2 block">
                <span className="block text-sm font-medium">Subtitle</span>
                <textarea
                  value={data.subtitle}
                  onChange={(event) => setData({ ...data, subtitle: event.target.value })}
                  rows={2}
                  className="w-full bg-black border border-zinc-800 px-3 py-2"
                />
              </label>

              <label className="space-y-2 block">
                <span className="block text-sm font-medium">Intro Copy</span>
                <textarea
                  value={data.intro}
                  onChange={(event) => setData({ ...data, intro: event.target.value })}
                  rows={4}
                  className="w-full bg-black border border-zinc-800 px-3 py-2"
                />
              </label>

              <div className="grid gap-4 md:grid-cols-[1fr_180px]">
                <label className="space-y-2">
                  <span className="block text-sm font-medium">CTA Label</span>
                  <input
                    value={data.ctaLabel}
                    onChange={(event) => setData({ ...data, ctaLabel: event.target.value })}
                    className="w-full bg-black border border-zinc-800 px-3 py-2"
                  />
                </label>
                <div className="space-y-2">
                  <span className="block text-sm font-medium">Hero Image</span>
                  <button
                    type="button"
                    onClick={() => setSelecting({ type: 'hero' })}
                    className="w-full px-3 py-2 border border-zinc-800 hover:bg-zinc-800"
                  >
                    Select Hero
                  </button>
                </div>
              </div>

              <label className="space-y-2 block">
                <span className="block text-sm font-medium">Hero Image URL</span>
                <input
                  value={data.heroImageUrl}
                  onChange={(event) => setData({ ...data, heroImageUrl: event.target.value })}
                  className="w-full bg-black border border-zinc-800 px-3 py-2"
                />
              </label>
            </div>

            <div className="border border-zinc-800 bg-black p-4">
              <p className="text-sm text-gray-400 mb-3">Hero Preview</p>
              <div className="aspect-[4/5] overflow-hidden border border-zinc-800 bg-zinc-950">
                {data.heroImageUrl ? (
                  <img src={data.heroImageUrl} alt="Hero preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-gray-500">No hero image selected</div>
                )}
              </div>
            </div>
          </div>

          <div className="mt-12">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h3 className="text-2xl font-bold">Portfolio Spreads</h3>
                <p className="mt-2 text-sm text-gray-400">Each spread can be reordered, duplicated, resized, aligned, and switched between details-right, details-left, or details-below layouts.</p>
              </div>
              <button
                type="button"
                onClick={() => setData((current) => ({ ...current, items: [...current.items, createEmptyItem()] }))}
                className="px-4 py-2 border border-zinc-800 hover:bg-zinc-800"
              >
                Add Spread
              </button>
            </div>

            <div className="space-y-5">
              {data.items.map((item, index) => (
                <div key={item.id} className="border border-zinc-800 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.24em] text-gray-500">Spread {String(index + 1).padStart(2, '0')}</p>
                      <p className="mt-2 text-sm text-gray-400">{item.imageUrl || 'No image selected yet'}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => moveItem(index, -1)} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800" disabled={index === 0}>Up</button>
                      <button type="button" onClick={() => moveItem(index, 1)} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800" disabled={index === data.items.length - 1}>Down</button>
                      <button type="button" onClick={() => duplicateItem(index)} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Duplicate</button>
                      <button type="button" onClick={() => setSelecting({ type: 'item', index })} className="px-3 py-1 border border-zinc-800 hover:bg-zinc-800">Select Image</button>
                      <button
                        type="button"
                        onClick={() => setData((current) => ({ ...current, items: current.items.filter((entry) => entry.id !== item.id) }))}
                        className="px-3 py-1 border border-red-500 text-red-500 hover:bg-red-500/10"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
                    <div className="border border-zinc-800 bg-black overflow-hidden">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex aspect-[3/4] items-center justify-center text-sm text-gray-500">No image</div>
                      )}
                    </div>

                    <div className="space-y-4">
                      <div className="grid gap-4 md:grid-cols-3">
                        <label className="space-y-2">
                          <span className="block text-sm font-medium">Spread Width</span>
                          <select
                            value={item.width}
                            onChange={(event) => updateItem(index, { width: event.target.value as GraphicsPortfolioWidth })}
                            className="w-full bg-black border border-zinc-800 px-3 py-2"
                          >
                            {WIDTH_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-2">
                          <span className="block text-sm font-medium">Image Alignment</span>
                          <select
                            value={item.alignment}
                            onChange={(event) => updateItem(index, { alignment: event.target.value as GraphicsPortfolioAlignment })}
                            className="w-full bg-black border border-zinc-800 px-3 py-2"
                          >
                            {ALIGNMENT_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-2">
                          <span className="block text-sm font-medium">Details Layout</span>
                          <select
                            value={item.detailsLayout}
                            onChange={(event) => updateItem(index, { detailsLayout: event.target.value as GraphicsPortfolioDetailsLayout })}
                            className="w-full bg-black border border-zinc-800 px-3 py-2"
                          >
                            {DETAILS_LAYOUT_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <label className="space-y-2 block">
                        <span className="block text-sm font-medium">Image URL</span>
                        <input
                          value={item.imageUrl}
                          onChange={(event) => updateItem(index, { imageUrl: event.target.value })}
                          className="w-full bg-black border border-zinc-800 px-3 py-2"
                        />
                      </label>

                      <div className="grid gap-4 md:grid-cols-2">
                        <label className="space-y-2">
                          <span className="block text-sm font-medium">Title</span>
                          <input
                            value={item.title}
                            onChange={(event) => updateItem(index, { title: event.target.value })}
                            className="w-full bg-black border border-zinc-800 px-3 py-2"
                          />
                        </label>
                        <label className="space-y-2">
                          <span className="block text-sm font-medium">Client</span>
                          <input
                            value={item.client}
                            onChange={(event) => updateItem(index, { client: event.target.value })}
                            className="w-full bg-black border border-zinc-800 px-3 py-2"
                          />
                        </label>
                      </div>

                      <div className="grid gap-4 md:grid-cols-[140px_1fr]">
                        <label className="space-y-2">
                          <span className="block text-sm font-medium">Year</span>
                          <input
                            value={item.year}
                            onChange={(event) => updateItem(index, { year: event.target.value })}
                            className="w-full bg-black border border-zinc-800 px-3 py-2"
                          />
                        </label>
                        <label className="space-y-2">
                          <span className="block text-sm font-medium">Description</span>
                          <textarea
                            value={item.description}
                            onChange={(event) => updateItem(index, { description: event.target.value })}
                            rows={4}
                            className="w-full bg-black border border-zinc-800 px-3 py-2"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <MediaSelector
        token={token}
        isOpen={Boolean(selecting)}
        onClose={() => setSelecting(null)}
        onSelect={(media) => {
          if (!selecting) return
          if (selecting.type === 'hero') {
            setData((current) => ({ ...current, heroImageUrl: media.url }))
          } else {
            updateItem(selecting.index, { imageUrl: media.url })
          }
          setSelecting(null)
        }}
        type="image"
        title={selecting?.type === 'hero' ? 'Select Portfolio Hero Image' : 'Select Portfolio Spread Image'}
      />
    </div>
  )
}
