import { useEffect, useState } from 'react'
import axios from 'axios'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { API_BASE } from '../../config'
import MediaSelector from './MediaSelector'

type VintageConceptItem = {
  id: string
  label: string
  title: string
  description: string
  image: string
}

type VintageContent = {
  heroTitle: string
  heroCopy: string
  detailsEyebrow: string
  detailsTitle: string
  detailsDescription: string
  reelTitle: string
  reelDescription: string
  releaseEyebrow: string
  releaseTitle: string
  releaseDescription: string
  concepts: VintageConceptItem[]
}

type Props = {
  token: string
  onSave?: () => void
}

const CONTENT_KEY = 'vintage_tees_content'

const defaultContent: VintageContent = {
  heroTitle: 'Vintage Tees',
  heroCopy: 'Limited RESILIENT vintage tees built around race-night graphics, worn cotton texture, and clean everyday fits.',
  detailsEyebrow: 'Product Details',
  detailsTitle: 'Built Around the Graphic',
  detailsDescription: 'Close-up artwork, print detail, and product framing for the vintage tee release.',
  reelTitle: 'Release Motion',
  reelDescription: 'Race-night texture, close product detail, and vintage tee artwork in motion.',
  releaseEyebrow: 'Release Notes',
  releaseTitle: 'Made for the vintage run.',
  releaseDescription: 'Track-inspired artwork, soft vintage styling, and a focused release built for collectors who want the graphic first.',
  concepts: [
    {
      id: 'helmet-airbrush',
      label: 'Vintage Tee 01',
      title: 'Helmet Airbrush Tee',
      description: 'Track art, scratched visor light, and worn-cotton texture on a race-night graphic tee.',
      image: '/showcase-assets/product-front.svg',
    },
    {
      id: 'helmet-detail',
      label: 'Vintage Tee 02',
      title: 'Pit Wall Detail Tee',
      description: 'A high-contrast back graphic with deep black, blue glow, and worn-in print energy.',
      image: '/showcase-assets/product-detail.svg',
    },
    {
      id: 'track-resilience',
      label: 'Vintage Tee 03',
      title: 'Track Resilience Tee',
      description: 'A vintage motorsport tee layout with a clean front hit and oversized back artwork.',
      image: '/showcase-assets/product-back.svg',
    },
  ],
}

function normalizeContent(value: Partial<VintageContent>): VintageContent {
  return {
    ...defaultContent,
    ...value,
    concepts: Array.isArray(value.concepts) ? value.concepts.map((item, index) => ({
      id: item.id || `concept-${index + 1}`,
      label: item.label || `Vintage Tee ${String(index + 1).padStart(2, '0')}`,
      title: item.title || 'Vintage Tee',
      description: item.description || '',
      image: item.image || '',
    })) : defaultContent.concepts,
  }
}

export default function VintageTeesContentEditor({ token, onSave }: Props) {
  const [content, setContent] = useState<VintageContent>(defaultContent)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [selectingImageIndex, setSelectingImageIndex] = useState<number | null>(null)

  useEffect(() => {
    void fetchContent()
  }, [])

  const fetchContent = async () => {
    setLoading(true)
    try {
      const response = await axios.get(`${API_BASE}/content/${CONTENT_KEY}`)
      if (response.data?.success && response.data?.data?.value) {
        setContent(normalizeContent(JSON.parse(response.data.data.value)))
      }
    } catch {
      setContent(defaultContent)
    } finally {
      setLoading(false)
    }
  }

  const updateConcept = (index: number, patch: Partial<VintageConceptItem>) => {
    setContent((current) => {
      const concepts = [...current.concepts]
      concepts[index] = { ...concepts[index], ...patch }
      return { ...current, concepts }
    })
  }

  const addConcept = () => {
    setContent((current) => ({
      ...current,
      concepts: [
        ...current.concepts,
        {
          id: `concept-${Date.now()}`,
          label: `Vintage Tee ${String(current.concepts.length + 1).padStart(2, '0')}`,
          title: 'New Vintage Tee Story',
          description: '',
          image: '',
        },
      ],
    }))
  }

  const removeConcept = (index: number) => {
    setContent((current) => {
      const concepts = [...current.concepts]
      concepts.splice(index, 1)
      return { ...current, concepts }
    })
  }

  const moveConcept = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= content.concepts.length) return

    setContent((current) => {
      const concepts = [...current.concepts]
      const [item] = concepts.splice(index, 1)
      concepts.splice(nextIndex, 0, item)
      return { ...current, concepts }
    })
  }

  const save = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const payload = { value: JSON.stringify(content), type: 'json' }
      const response = await axios.put(`${API_BASE}/content/${CONTENT_KEY}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.data?.success) {
        setMessage('Vintage tee content saved.')
        onSave?.()
      }
    } catch (error: any) {
      setMessage(error.response?.data?.error || 'Failed to save vintage tee content.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-zinc-900 p-6 border border-zinc-800">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-bold">Vintage Tees Page</h3>
          <p className="mt-2 text-sm text-gray-400">
            Edit, remove, and reorder the concept imagery and copy shown below the vintage product store.
          </p>
        </div>
        <button
          type="button"
          onClick={save}
          disabled={saving || loading}
          className="bg-white px-5 py-3 text-sm font-bold text-black transition-colors hover:bg-gray-200 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Vintage Page'}
        </button>
      </div>

      {message && (
        <div className="mb-5 border border-zinc-700 bg-black px-4 py-3 text-sm text-gray-300">{message}</div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Hero Title</span>
          <input
            value={content.heroTitle}
            onChange={(event) => setContent({ ...content, heroTitle: event.target.value })}
            className="w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Hero Copy</span>
          <input
            value={content.heroCopy}
            onChange={(event) => setContent({ ...content, heroCopy: event.target.value })}
            className="w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Details Eyebrow</span>
          <input
            value={content.detailsEyebrow}
            onChange={(event) => setContent({ ...content, detailsEyebrow: event.target.value })}
            className="w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Details Title</span>
          <input
            value={content.detailsTitle}
            onChange={(event) => setContent({ ...content, detailsTitle: event.target.value })}
            className="w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
        <label className="block lg:col-span-2">
          <span className="mb-2 block text-sm font-medium">Details Description</span>
          <textarea
            value={content.detailsDescription}
            onChange={(event) => setContent({ ...content, detailsDescription: event.target.value })}
            className="h-24 w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Motion Title</span>
          <input
            value={content.reelTitle}
            onChange={(event) => setContent({ ...content, reelTitle: event.target.value })}
            className="w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Motion Description</span>
          <input
            value={content.reelDescription}
            onChange={(event) => setContent({ ...content, reelDescription: event.target.value })}
            className="w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Release Eyebrow</span>
          <input
            value={content.releaseEyebrow}
            onChange={(event) => setContent({ ...content, releaseEyebrow: event.target.value })}
            className="w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Release Title</span>
          <input
            value={content.releaseTitle}
            onChange={(event) => setContent({ ...content, releaseTitle: event.target.value })}
            className="w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
        <label className="block lg:col-span-2">
          <span className="mb-2 block text-sm font-medium">Release Description</span>
          <textarea
            value={content.releaseDescription}
            onChange={(event) => setContent({ ...content, releaseDescription: event.target.value })}
            className="h-24 w-full border border-zinc-800 bg-black px-3 py-2"
          />
        </label>
      </div>

      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h4 className="text-lg font-bold">Concept Cards</h4>
          <button
            type="button"
            onClick={addConcept}
            className="inline-flex items-center gap-2 border border-zinc-700 px-4 py-2 text-sm font-bold hover:border-white"
          >
            <Plus size={16} /> Add Concept
          </button>
        </div>

        <div className="grid gap-4">
          {content.concepts.map((concept, index) => (
            <div key={concept.id} className="grid gap-4 border border-zinc-800 bg-black p-4 lg:grid-cols-[12rem_1fr_auto]">
              <div>
                {concept.image ? (
                  <img src={concept.image} alt="" className="aspect-[4/5] w-full object-cover bg-zinc-900" />
                ) : (
                  <div className="grid aspect-[4/5] w-full place-items-center bg-zinc-900 text-xs text-gray-500">No image</div>
                )}
                <button
                  type="button"
                  onClick={() => setSelectingImageIndex(index)}
                  className="mt-3 w-full border border-zinc-700 px-3 py-2 text-sm hover:border-white"
                >
                  Select Image
                </button>
              </div>
              <div className="grid content-start gap-3">
                <input
                  value={concept.label}
                  onChange={(event) => updateConcept(index, { label: event.target.value })}
                  placeholder="Label"
                  className="border border-zinc-800 bg-zinc-950 px-3 py-2"
                />
                <input
                  value={concept.title}
                  onChange={(event) => updateConcept(index, { title: event.target.value })}
                  placeholder="Title"
                  className="border border-zinc-800 bg-zinc-950 px-3 py-2"
                />
                <textarea
                  value={concept.description}
                  onChange={(event) => updateConcept(index, { description: event.target.value })}
                  placeholder="Description"
                  className="h-24 border border-zinc-800 bg-zinc-950 px-3 py-2"
                />
                <input
                  value={concept.image}
                  onChange={(event) => updateConcept(index, { image: event.target.value })}
                  placeholder="Image URL"
                  className="border border-zinc-800 bg-zinc-950 px-3 py-2"
                />
              </div>
              <div className="flex gap-2 lg:flex-col">
                <button
                  type="button"
                  onClick={() => moveConcept(index, -1)}
                  disabled={index === 0}
                  className="border border-zinc-700 p-3 hover:border-white disabled:opacity-30"
                  aria-label="Move concept up"
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => moveConcept(index, 1)}
                  disabled={index === content.concepts.length - 1}
                  className="border border-zinc-700 p-3 hover:border-white disabled:opacity-30"
                  aria-label="Move concept down"
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => removeConcept(index)}
                  className="border border-red-500/70 p-3 text-red-400 hover:bg-red-500/10"
                  aria-label="Remove concept"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <MediaSelector
        token={token}
        isOpen={selectingImageIndex !== null}
        onClose={() => setSelectingImageIndex(null)}
        onSelect={(media) => {
          if (selectingImageIndex === null) return
          updateConcept(selectingImageIndex, { image: media.url })
          setSelectingImageIndex(null)
        }}
        type="image"
        title="Select Vintage Concept Image"
      />
    </div>
  )
}
