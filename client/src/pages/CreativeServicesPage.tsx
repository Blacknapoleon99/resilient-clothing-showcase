import { ChangeEvent, DragEvent, FormEvent, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { Link, useSearchParams } from 'react-router-dom'
import { API_BASE } from '../config'

type DepositTier = 'small' | 'medium' | 'large'

type ReferenceUpload = {
  id: string
  draftId: string
  url: string
  originalName: string
  mimeType: string
  size: number
  localPreviewUrl: string
}

type FormState = {
  fullName: string
  email: string
  phone: string
  companyName: string
  websiteUrl: string
  instagramHandle: string
  serviceType: string
  depositTier: DepositTier
  projectTimeline: string
  projectSummary: string
  deliverables: string
  inspirationNotes: string
  additionalNotes: string
  agreementAccepted: boolean
}

const MAX_REFERENCE_FILES = 6
const MAX_REFERENCE_SIZE_BYTES = 10 * 1024 * 1024
const ACCEPTED_REFERENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const GRAPHICS_PORTFOLIO_URL = '/graphics-portfolio'
const WEB_PORTFOLIO_URL = 'https://sketch-portfolio-catalog.pages.dev/'

const serviceOptions = [
  {
    value: 'web_design',
    label: 'Web Design',
    description: 'Sites, landing pages, ecommerce builds, UX refinements, and digital layout direction.',
  },
  {
    value: 'graphic_design',
    label: 'Graphic Design',
    description: 'Campaign graphics, product visuals, social assets, print work, and brand support.',
  },
]

function createDraftId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function CreativeServicesPage() {
  const [searchParams] = useSearchParams()
  const [draftId] = useState(() => createDraftId())
  const [form, setForm] = useState<FormState>({
    fullName: '',
    email: '',
    phone: '',
    companyName: '',
    websiteUrl: '',
    instagramHandle: '',
    serviceType: 'web_design',
    depositTier: 'small',
    projectTimeline: '',
    projectSummary: '',
    deliverables: '',
    inspirationNotes: '',
    additionalNotes: '',
    agreementAccepted: false,
  })
  const [references, setReferences] = useState<ReferenceUpload[]>([])
  const [uploadingCount, setUploadingCount] = useState(0)
  const [uploadError, setUploadError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const previewUrlsRef = useRef<string[]>([])

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      previewUrlsRef.current = []
    }
  }, [])

  const checkoutCancelled = searchParams.get('checkout_cancelled') === '1'
  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return

    setUploadError('')

    if (references.length + files.length > MAX_REFERENCE_FILES) {
      setUploadError(`You can upload up to ${MAX_REFERENCE_FILES} reference images.`)
      return
    }

    const validFiles = files.filter((file) => {
      if (!ACCEPTED_REFERENCE_TYPES.includes(file.type)) {
        setUploadError(`Unsupported file type: ${file.name}. Use JPG, PNG, or WebP.`)
        return false
      }
      if (file.size > MAX_REFERENCE_SIZE_BYTES) {
        setUploadError(`"${file.name}" is too large. Max size is 10 MB.`)
        return false
      }
      return true
    })

    if (validFiles.length === 0) return

    setUploadingCount((count) => count + validFiles.length)

    for (const file of validFiles) {
      const previewUrl = URL.createObjectURL(file)
      previewUrlsRef.current.push(previewUrl)
      try {
        const formData = new FormData()
        formData.append('draftId', draftId)
        formData.append('file', file)

        const response = await axios.post(`${API_BASE}/service-requests/upload-reference`, formData)
        const uploaded = response.data?.data

        if (!response.data?.success || !uploaded) {
          throw new Error(response.data?.error || 'Upload failed')
        }

        setReferences((current) => [
          ...current,
          {
            id: uploaded.id,
            draftId: uploaded.draftId,
            url: uploaded.url,
            originalName: uploaded.originalName,
            mimeType: uploaded.mimeType,
            size: uploaded.size,
            localPreviewUrl: previewUrl,
          },
        ])
      } catch (error: any) {
        URL.revokeObjectURL(previewUrl)
        previewUrlsRef.current = previewUrlsRef.current.filter((url) => url !== previewUrl)
        setUploadError(error.response?.data?.error || error.message || 'Failed to upload reference image.')
      } finally {
        setUploadingCount((count) => Math.max(0, count - 1))
      }
    }
  }

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    await uploadFiles(files)
    event.target.value = ''
  }

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    await uploadFiles(Array.from(event.dataTransfer.files || []))
  }

  const removeReference = async (reference: ReferenceUpload) => {
    try {
      await axios.delete(`${API_BASE}/service-requests/upload-reference/${reference.id}`, {
        data: { draftId },
      })
      URL.revokeObjectURL(reference.localPreviewUrl)
      previewUrlsRef.current = previewUrlsRef.current.filter((url) => url !== reference.localPreviewUrl)
      setReferences((current) => current.filter((item) => item.id !== reference.id))
    } catch (error: any) {
      setUploadError(error.response?.data?.error || 'Failed to remove reference image.')
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitError('')

    if (!form.agreementAccepted) {
      setSubmitError('You need to confirm the deposit terms before continuing.')
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        draftId,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        companyName: form.companyName.trim() || undefined,
        websiteUrl: form.websiteUrl.trim() || undefined,
        instagramHandle: form.instagramHandle.trim() || undefined,
        serviceType: form.serviceType,
        depositTier: form.depositTier,
        projectTimeline: form.projectTimeline.trim() || undefined,
        projectSummary: form.projectSummary.trim(),
        deliverables: form.deliverables.trim() || undefined,
        inspirationNotes: form.inspirationNotes.trim() || undefined,
        additionalNotes: form.additionalNotes.trim() || undefined,
        referenceIds: references.map((reference) => reference.id),
      }

      const response = await axios.post(`${API_BASE}/service-requests/deposit-session`, payload)

      if (!response.data?.success || !response.data?.data?.url) {
        throw new Error(response.data?.error || 'Failed to start checkout')
      }

      window.location.href = response.data.data.url
    } catch (error: any) {
      setSubmitError(error.response?.data?.error || error.message || 'Failed to create deposit checkout.')
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto grid min-h-screen max-w-7xl gap-8 px-5 py-8 lg:grid-cols-[0.92fr_1.08fr] lg:px-8">
        <section className="relative overflow-hidden border border-white/10 bg-zinc-950/80 p-6 sm:p-8">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.16),transparent_42%),linear-gradient(180deg,rgba(255,255,255,0.06),transparent_62%)]" />
          <div className="relative">
            <img src="/logo-text.png" alt="RESILIENT" className="mb-8 h-10 w-auto object-contain" />

            <p className="text-[11px] uppercase tracking-[0.38em] text-zinc-400">Creative Deposit Request</p>
            <h1 className="mt-4 max-w-xl text-4xl font-black uppercase tracking-tight sm:text-5xl">
              Web and graphics design, outside the merch storefront.
            </h1>

            <div className="mt-8 space-y-4 border-t border-white/10 pt-6">
              <div className="border border-amber-300/30 bg-amber-300/10 p-5">
                <p className="text-[11px] uppercase tracking-[0.3em] text-amber-100/80">Deposit Required</p>
                <p className="mt-3 text-lg font-bold uppercase tracking-[0.04em] text-white">
                  Before any work is done, a deposit is required.
                </p>
                <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-300">
                  Complete the intake below, upload any references you want us to review, and continue to checkout to
                  lock in the project before kickoff.
                </p>
              </div>

              <div className="grid gap-3 border border-white/10 bg-white/[0.02] p-4 text-sm text-zinc-300">
                <p>Reference uploads: up to 6 images, max 10 MB each, JPG/PNG/WebP.</p>
                <p>Deposit terms: non-refundable and applied toward the final approved invoice.</p>
              </div>

              <div className="border border-fuchsia-400/30 bg-fuchsia-400/10 p-5">
                <p className="text-[11px] uppercase tracking-[0.3em] text-fuchsia-100/80">Graphics Portfolio</p>
                <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-200">
                  Browse the standalone graphics portfolio to review JPEG campaign boards, poster work, and visual direction before you submit a request.
                </p>
                <Link
                  to={GRAPHICS_PORTFOLIO_URL}
                  className="mt-4 inline-flex items-center justify-center border border-fuchsia-200/40 bg-white px-5 py-3 text-xs font-black uppercase tracking-[0.24em] text-black transition-colors hover:bg-fuchsia-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  View Graphics Portfolio
                </Link>
              </div>

              <div className="border border-cyan-300/30 bg-cyan-300/10 p-5">
                <p className="text-[11px] uppercase tracking-[0.3em] text-cyan-100/80">Web Portfolio</p>
                <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-200">
                  Review live website catalog work and web layout direction before starting a web design request.
                </p>
                <a
                  href={WEB_PORTFOLIO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center justify-center border border-cyan-100/40 bg-white px-5 py-3 text-xs font-black uppercase tracking-[0.24em] text-black transition-colors hover:bg-cyan-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  View Web Portfolio
                </a>
              </div>

              {checkoutCancelled && (
                <div className="border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-100">
                  Checkout was cancelled. Your request was not marked as paid. You can adjust the details below and try
                  again.
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="border border-white/10 bg-zinc-950 p-6 shadow-[0_30px_80px_rgba(0,0,0,0.4)] sm:p-8">
          <div className="mb-8">
            <p className="text-[11px] uppercase tracking-[0.28em] text-zinc-500">Project Intake</p>
            <h2 className="mt-3 text-3xl font-black uppercase tracking-tight">Tell us exactly what needs to get built.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">
              Need visual references first? Open the{' '}
              <Link to={GRAPHICS_PORTFOLIO_URL} className="font-semibold text-white underline decoration-white/30 underline-offset-4 transition-colors hover:text-zinc-200">
                graphics portfolio
              </Link>
              {' '}or{' '}
              <a href={WEB_PORTFOLIO_URL} target="_blank" rel="noreferrer" className="font-semibold text-white underline decoration-white/30 underline-offset-4 transition-colors hover:text-zinc-200">
                web portfolio
              </a>
              {' '}before filling out the request.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Full Name *</span>
                <input
                  value={form.fullName}
                  onChange={(event) => updateField('fullName', event.target.value)}
                  required
                  className="w-full border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                  placeholder="Your full name"
                />
              </label>

              <label className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Email *</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) => updateField('email', event.target.value)}
                  required
                  className="w-full border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                  placeholder="you@example.com"
                />
              </label>

              <label className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Phone *</span>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) => updateField('phone', event.target.value)}
                  required
                  className="w-full border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                  placeholder="+1 (555) 000-0000"
                />
              </label>

              <div className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Service Type *</span>
                <div className="grid gap-3 sm:grid-cols-2">
                  {serviceOptions.map((option) => {
                    const selected = form.serviceType === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => updateField('serviceType', option.value)}
                        className={`border p-4 text-left transition-colors ${
                          selected
                            ? 'border-white bg-white text-black'
                            : 'border-white/10 bg-black hover:border-white/40'
                        }`}
                      >
                        <p className="text-xs font-bold uppercase tracking-[0.24em]">{option.label}</p>
                        <p className={`mt-3 text-sm leading-6 ${selected ? 'text-black/75' : 'text-zinc-400'}`}>
                          {option.description}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Company</span>
                <input
                  value={form.companyName}
                  onChange={(event) => updateField('companyName', event.target.value)}
                  className="w-full border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                  placeholder="Brand, company, or studio name"
                />
              </label>

              <label className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Website URL</span>
                <input
                  type="url"
                  value={form.websiteUrl}
                  onChange={(event) => updateField('websiteUrl', event.target.value)}
                  className="w-full border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                  placeholder="https://your-site.com"
                />
              </label>

              <label className="space-y-2 md:col-span-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Instagram Handle</span>
                <input
                  value={form.instagramHandle}
                  onChange={(event) => updateField('instagramHandle', event.target.value)}
                  className="w-full border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                  placeholder="@brand or profile link"
                />
              </label>
            </div>

            <div className="grid gap-4">
              <label className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Project Summary *</span>
                <textarea
                  value={form.projectSummary}
                  onChange={(event) => updateField('projectSummary', event.target.value)}
                  required
                  rows={5}
                  className="w-full resize-y border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                  placeholder="What are you building, why does it matter, and what needs to happen first..."
                />
              </label>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2">
                  <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Project Timeline</span>
                  <input
                    value={form.projectTimeline}
                    onChange={(event) => updateField('projectTimeline', event.target.value)}
                    className="w-full border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                    placeholder="Needed by late April, flexible, asap, etc."
                  />
                </label>

                <label className="space-y-2">
                  <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Deliverables</span>
                  <input
                    value={form.deliverables}
                    onChange={(event) => updateField('deliverables', event.target.value)}
                    className="w-full border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                    placeholder="Landing page, IG graphics, product mockups, brand deck..."
                  />
                </label>
              </div>

              <label className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Inspiration Notes</span>
                <textarea
                  value={form.inspirationNotes}
                  onChange={(event) => updateField('inspirationNotes', event.target.value)}
                  rows={4}
                  className="w-full resize-y border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                  placeholder="Links, direction, preferred references, competitors, what you do or do not want..."
                />
              </label>

              <label className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Additional Notes</span>
                <textarea
                  value={form.additionalNotes}
                  onChange={(event) => updateField('additionalNotes', event.target.value)}
                  rows={4}
                  className="w-full resize-y border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white"
                  placeholder="Anything else that should be attached to the scope or payment request."
                />
              </label>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Reference Uploads</p>
                  <p className="mt-1 text-sm text-zinc-500">
                    Up to {MAX_REFERENCE_FILES} files. Upload product references, layout examples, moodboards, or sketches.
                  </p>
                </div>
                <div className="text-right text-xs uppercase tracking-[0.18em] text-zinc-500">
                  {references.length}/{MAX_REFERENCE_FILES} uploaded
                </div>
              </div>

              <div
                onDragOver={(event) => event.preventDefault()}
                onDrop={handleDrop}
                className="relative border border-dashed border-white/20 bg-white/[0.03] px-5 py-8 text-center"
              >
                <input
                  type="file"
                  accept={ACCEPTED_REFERENCE_TYPES.join(',')}
                  multiple
                  onChange={handleFileSelect}
                  disabled={uploadingCount > 0 || references.length >= MAX_REFERENCE_FILES}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                />
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-white">Drag files here or click to upload</p>
                <p className="mt-2 text-sm text-zinc-500">JPG, PNG, or WebP. 10 MB max per image.</p>
                {uploadingCount > 0 && <p className="mt-4 text-xs uppercase tracking-[0.24em] text-zinc-300">Uploading {uploadingCount} file(s)...</p>}
              </div>

              {uploadError && (
                <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">{uploadError}</div>
              )}

              {references.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {references.map((reference) => (
                    <div key={reference.id} className="border border-white/10 bg-white/[0.03] p-3">
                      <div className="aspect-square overflow-hidden bg-zinc-900">
                        <img src={reference.localPreviewUrl} alt={reference.originalName} className="h-full w-full object-cover" />
                      </div>
                      <div className="mt-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{reference.originalName}</p>
                          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-zinc-500">{formatFileSize(reference.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeReference(reference)}
                          className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400 transition-colors hover:text-white"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <label className="flex items-start gap-3 border border-white/10 bg-white/[0.03] p-4 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={form.agreementAccepted}
                onChange={(event) => updateField('agreementAccepted', event.target.checked)}
                className="mt-1 h-4 w-4 border border-white/40 bg-black accent-white"
              />
              <span>
                I understand that before any work begins a deposit is required, it is non-refundable, and it is applied
                toward the final invoice.
              </span>
            </label>

            {submitError && (
              <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">{submitError}</div>
            )}

            <div className="flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-md">
                <p className="text-xs uppercase tracking-[0.18em] text-zinc-500">Project Checkout</p>
                <p className="mt-1 text-sm leading-6 text-zinc-300">
                  Submit the project intake and continue to the required deposit checkout to secure the booking.
                </p>
              </div>
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                type="submit"
                disabled={isSubmitting || uploadingCount > 0}
                className="inline-flex items-center justify-center bg-white px-8 py-4 text-sm font-black uppercase tracking-[0.24em] text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? 'Opening Checkout...' : 'Continue To Checkout'}
              </motion.button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
