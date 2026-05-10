import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Save, Search, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react'
import { API_BASE } from '../../config'
import {
  DEFAULT_SEO_SETTINGS,
  SEO_PAGE_LABELS,
  normalizeSeoSettings,
  type SeoPageKey,
  type SeoSettings,
} from '../../utils/seo'

type Product = {
  id: string
  name: string
  description?: string
  price?: number
  stockQuantity?: number
  frontImage?: string
  images?: string[]
}

const PAGE_KEYS = Object.keys(SEO_PAGE_LABELS) as SeoPageKey[]

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length
}

function titleStatus(title: string) {
  if (!title.trim()) return 'Missing title'
  if (title.length > 65) return 'Long title'
  if (title.length < 20) return 'Short title'
  return 'Good'
}

function descriptionStatus(description: string) {
  if (!description.trim()) return 'Missing description'
  if (description.length > 170) return 'Long description'
  if (description.length < 80) return 'Short description'
  return 'Good'
}

export default function SeoManager({ token }: { token: string }) {
  const [settings, setSettings] = useState<SeoSettings>(DEFAULT_SEO_SETTINGS)
  const [products, setProducts] = useState<Product[]>([])
  const [activePage, setActivePage] = useState<SeoPageKey>('home')
  const [selectedProductId, setSelectedProductId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const selectedProduct = products.find((product) => product.id === selectedProductId)
  const selectedOverride = settings.productOverrides.find((item) => item.productId === selectedProductId)

  const audit = useMemo(() => {
    const pageIssues = PAGE_KEYS.flatMap((key) => {
      const page = settings.pages[key]
      const issues: string[] = []
      if (titleStatus(page.title) !== 'Good') issues.push(`${SEO_PAGE_LABELS[key]}: ${titleStatus(page.title)}`)
      if (descriptionStatus(page.description) !== 'Good') issues.push(`${SEO_PAGE_LABELS[key]}: ${descriptionStatus(page.description)}`)
      if (!page.path.startsWith('/')) issues.push(`${SEO_PAGE_LABELS[key]}: path should start with /`)
      return issues
    })

    const productIssues = products.flatMap((product) => {
      const override = settings.productOverrides.find((item) => item.productId === product.id)
      const description = override?.description || product.description || ''
      const issues: string[] = []
      if (!product.frontImage && !product.images?.[0] && !override?.image) issues.push(`${product.name}: no SEO image`)
      if (!override?.imageAlt?.trim()) issues.push(`${product.name}: missing editable image alt text`)
      if (descriptionStatus(description) === 'Missing description') issues.push(`${product.name}: missing description`)
      if (Number(product.price || 0) > 0 && Number(product.price || 0) < 5) issues.push(`${product.name}: launch check price is under $5 and will be excluded from feeds`)
      if (/\btest\b/i.test(product.name)) issues.push(`${product.name}: launch check product name contains "test" and will be excluded from feeds`)
      return issues
    })

    return [...pageIssues, ...productIssues]
  }, [products, settings])

  useEffect(() => {
    void load()
  }, [])

  const load = async () => {
    setLoading(true)
    setMessage('')
    try {
      const [contentResponse, productsResponse] = await Promise.all([
        axios.get(`${API_BASE}/content/seo_settings`).catch((error) => error.response),
        axios.get(`${API_BASE}/products`),
      ])

      if (contentResponse?.data?.success && contentResponse.data.data?.value) {
        setSettings(normalizeSeoSettings(JSON.parse(contentResponse.data.data.value)))
      } else {
        setSettings(DEFAULT_SEO_SETTINGS)
      }

      if (productsResponse.data?.success) {
        setProducts(productsResponse.data.data || [])
        setSelectedProductId(productsResponse.data.data?.[0]?.id || '')
      }
    } catch (error) {
      console.error('Failed to load SEO settings:', error)
      setMessage('Failed to load SEO settings')
    } finally {
      setLoading(false)
    }
  }

  const save = async () => {
    setSaving(true)
    setMessage('')
    try {
      const payload = normalizeSeoSettings({
        ...settings,
        updatedAt: new Date().toISOString(),
      })
      await axios.put(
        `${API_BASE}/content/seo_settings`,
        { value: JSON.stringify(payload), type: 'json' },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setSettings(payload)
      setMessage('SEO settings saved. Runtime metadata updates immediately; sitemap/robots files update on the next client deploy.')
    } catch (error: any) {
      setMessage(error.response?.data?.error || 'Failed to save SEO settings')
    } finally {
      setSaving(false)
    }
  }

  const updateSettings = (patch: Partial<SeoSettings>) => {
    setSettings((current) => normalizeSeoSettings({ ...current, ...patch }))
  }

  const updatePage = (key: SeoPageKey, patch: Partial<SeoSettings['pages'][SeoPageKey]>) => {
    setSettings((current) => normalizeSeoSettings({
      ...current,
      pages: {
        ...current.pages,
        [key]: {
          ...current.pages[key],
          ...patch,
        },
      },
    }))
  }

  const updateProductOverride = (patch: Record<string, string | boolean>) => {
    if (!selectedProductId) return
    setSettings((current) => {
      const existing = current.productOverrides.find((item) => item.productId === selectedProductId)
      const next = existing
        ? { ...existing, ...patch }
        : { productId: selectedProductId, ...patch }
      return normalizeSeoSettings({
        ...current,
        productOverrides: [
          ...current.productOverrides.filter((item) => item.productId !== selectedProductId),
          next,
        ],
      })
    })
  }

  const clearProductOverride = () => {
    if (!selectedProductId) return
    setSettings((current) => normalizeSeoSettings({
      ...current,
      productOverrides: current.productOverrides.filter((item) => item.productId !== selectedProductId),
    }))
  }

  if (loading) {
    return <div className="p-8 text-center text-zinc-400">Loading SEO settings...</div>
  }

  const activePageSettings = settings.pages[activePage]
  const productDescription = selectedOverride?.description || selectedProduct?.description || ''
  const productImage = selectedOverride?.image || selectedProduct?.frontImage || selectedProduct?.images?.[0] || settings.defaultImage

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-4xl font-black flex items-center gap-3">
            <Search size={34} />
            SEO Control Center
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Edit search titles, descriptions, social previews, product overrides, and sitemap inclusion rules.
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={load} className="flex items-center gap-2 border border-zinc-700 px-4 py-3 text-sm hover:bg-zinc-800">
            <RefreshCw size={16} />
            Reload
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-2 bg-white px-5 py-3 text-sm font-bold text-black hover:bg-zinc-200 disabled:opacity-50"
          >
            <Save size={16} />
            {saving ? 'Saving...' : 'Save SEO'}
          </button>
        </div>
      </div>

      {message && (
        <div className="border border-zinc-700 bg-zinc-900 p-4 text-sm text-zinc-200">{message}</div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="border border-zinc-800 bg-zinc-900 p-6">
            <h3 className="mb-4 text-2xl font-bold">Global Defaults</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm text-zinc-400">Site Name</span>
                <input value={settings.siteName} onChange={(event) => updateSettings({ siteName: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-zinc-400">Default Social Image URL</span>
                <input value={settings.defaultImage} onChange={(event) => updateSettings({ defaultImage: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" />
              </label>
              <label className="block md:col-span-2">
                <span className="mb-2 block text-sm text-zinc-400">Default Description</span>
                <textarea value={settings.defaultDescription} onChange={(event) => updateSettings({ defaultDescription: event.target.value })} className="h-24 w-full border border-zinc-800 bg-black px-4 py-3" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-zinc-400">Product Title Template</span>
                <input value={settings.productTitleTemplate} onChange={(event) => updateSettings({ productTitleTemplate: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" />
                <span className="mt-1 block text-xs text-zinc-500">Use {'{productName}'}.</span>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-zinc-400">Product Description Template</span>
                <input value={settings.productDescriptionTemplate} onChange={(event) => updateSettings({ productDescriptionTemplate: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" />
                <span className="mt-1 block text-xs text-zinc-500">Use {'{productName}'} and {'{description}'}.</span>
              </label>
              <div className="border border-zinc-800 bg-black p-4 md:col-span-2">
                <p className="text-sm font-bold text-white">Merchant Center Feed</p>
                <p className="mt-1 text-sm text-zinc-400">
                  Submit <a href="/google-products.xml" target="_blank" rel="noopener noreferrer" className="text-white underline">https://example.com/google-products.xml</a> in Google Merchant Center after the next client deploy.
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  The feed uses active products, SEO product overrides, price, stock availability, image, brand, and condition.
                </p>
              </div>
            </div>
          </section>

          <section className="border border-zinc-800 bg-zinc-900 p-6">
            <div className="mb-4 flex flex-wrap gap-2">
              {PAGE_KEYS.map((key) => (
                <button
                  key={key}
                  onClick={() => setActivePage(key)}
                  className={`px-3 py-2 text-sm font-bold ${activePage === key ? 'bg-white text-black' : 'bg-black text-zinc-300 hover:bg-zinc-800'}`}
                >
                  {SEO_PAGE_LABELS[key]}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="mb-2 block text-sm text-zinc-400">Meta Title</span>
                <input value={activePageSettings.title} onChange={(event) => updatePage(activePage, { title: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" />
                <span className="mt-1 block text-xs text-zinc-500">{activePageSettings.title.length} chars - {titleStatus(activePageSettings.title)}</span>
              </label>
              <label className="block md:col-span-2">
                <span className="mb-2 block text-sm text-zinc-400">Meta Description</span>
                <textarea value={activePageSettings.description} onChange={(event) => updatePage(activePage, { description: event.target.value })} className="h-24 w-full border border-zinc-800 bg-black px-4 py-3" />
                <span className="mt-1 block text-xs text-zinc-500">{activePageSettings.description.length} chars, {countWords(activePageSettings.description)} words - {descriptionStatus(activePageSettings.description)}</span>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-zinc-400">Canonical Path</span>
                <input value={activePageSettings.path} onChange={(event) => updatePage(activePage, { path: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-zinc-400">Social Image URL</span>
                <input value={activePageSettings.image || ''} onChange={(event) => updatePage(activePage, { image: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" placeholder={settings.defaultImage} />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-zinc-400">Sitemap Priority</span>
                <input value={activePageSettings.sitemapPriority || '0.5'} onChange={(event) => updatePage(activePage, { sitemapPriority: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-zinc-400">Change Frequency</span>
                <select value={activePageSettings.changefreq || 'monthly'} onChange={(event) => updatePage(activePage, { changefreq: event.target.value as any })} className="w-full border border-zinc-800 bg-black px-4 py-3">
                  {['daily', 'weekly', 'monthly', 'yearly', 'never'].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-3 md:col-span-2">
                <input type="checkbox" checked={Boolean(activePageSettings.noIndex)} onChange={(event) => updatePage(activePage, { noIndex: event.target.checked })} className="h-4 w-4 accent-white" />
                <span className="text-sm text-zinc-300">Noindex this page and exclude it from sitemap.</span>
              </label>
            </div>
          </section>

          <section className="border border-zinc-800 bg-zinc-900 p-6">
            <h3 className="mb-4 text-2xl font-bold">Product SEO Overrides</h3>
            <select value={selectedProductId} onChange={(event) => setSelectedProductId(event.target.value)} className="mb-4 w-full border border-zinc-800 bg-black px-4 py-3">
              {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
            </select>
            {selectedProduct && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="block md:col-span-2">
                  <span className="mb-2 block text-sm text-zinc-400">Override Title</span>
                  <input value={selectedOverride?.title || ''} onChange={(event) => updateProductOverride({ title: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" placeholder={settings.productTitleTemplate.replace('{productName}', selectedProduct.name)} />
                </label>
                <label className="block md:col-span-2">
                  <span className="mb-2 block text-sm text-zinc-400">Override Description</span>
                  <textarea value={selectedOverride?.description || ''} onChange={(event) => updateProductOverride({ description: event.target.value })} className="h-24 w-full border border-zinc-800 bg-black px-4 py-3" placeholder={selectedProduct.description || settings.defaultDescription} />
                </label>
                <label className="block md:col-span-2">
                  <span className="mb-2 block text-sm text-zinc-400">Override Social Image URL</span>
                  <input value={selectedOverride?.image || ''} onChange={(event) => updateProductOverride({ image: event.target.value })} className="w-full border border-zinc-800 bg-black px-4 py-3" placeholder={productImage} />
                </label>
                <label className="block md:col-span-2">
                  <span className="mb-2 block text-sm text-zinc-400">Product Image Alt Text</span>
                  <input
                    value={selectedOverride?.imageAlt || ''}
                    onChange={(event) => updateProductOverride({ imageAlt: event.target.value })}
                    className="w-full border border-zinc-800 bg-black px-4 py-3"
                    placeholder={`${selectedProduct.name} product image by ${settings.siteName}`}
                  />
                  <span className="mt-1 block text-xs text-zinc-500">Used for product-page image accessibility and image SEO.</span>
                </label>
                <label className="flex items-center gap-3">
                  <input type="checkbox" checked={Boolean(selectedOverride?.noIndex)} onChange={(event) => updateProductOverride({ noIndex: event.target.checked })} className="h-4 w-4 accent-white" />
                  <span className="text-sm text-zinc-300">Noindex this product</span>
                </label>
                <button onClick={clearProductOverride} className="border border-zinc-700 px-4 py-3 text-sm hover:bg-zinc-800">Clear Override</button>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="border border-zinc-800 bg-zinc-900 p-5">
            <h3 className="mb-4 text-xl font-bold">SEO Audit</h3>
            {audit.length === 0 ? (
              <div className="flex items-start gap-3 text-green-400">
                <CheckCircle2 size={20} />
                <p className="text-sm">No obvious SEO metadata issues found.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {audit.slice(0, 12).map((issue) => (
                  <div key={issue} className="flex gap-3 text-sm text-yellow-300">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <span>{issue}</span>
                  </div>
                ))}
                {audit.length > 12 && <p className="text-xs text-zinc-500">+{audit.length - 12} more issues.</p>}
              </div>
            )}
          </section>

          <section className="border border-zinc-800 bg-zinc-900 p-5">
            <h3 className="mb-4 text-xl font-bold">Search Preview</h3>
            <div className="rounded bg-white p-4 text-black">
              <p className="text-sm text-green-700">example.com{activePageSettings.path}</p>
              <p className="mt-1 text-lg text-blue-700">{activePageSettings.title || 'Missing title'}</p>
              <p className="mt-1 text-sm text-zinc-700">{activePageSettings.description || 'Missing description'}</p>
            </div>
          </section>

          <section className="border border-zinc-800 bg-zinc-900 p-5">
            <h3 className="mb-4 text-xl font-bold">Product Preview</h3>
            {selectedProduct ? (
              <div className="rounded bg-white p-4 text-black">
                {productImage && <img src={productImage} alt="" className="mb-3 h-28 w-full object-contain bg-zinc-100" />}
                <p className="text-sm text-green-700">example.com/product/{selectedProduct.id}</p>
                <p className="mt-1 text-lg text-blue-700">{selectedOverride?.title || settings.productTitleTemplate.replace('{productName}', selectedProduct.name)}</p>
                <p className="mt-1 text-sm text-zinc-700">{productDescription || 'Missing product description'}</p>
                <p className="mt-3 border-t border-zinc-200 pt-3 text-xs text-zinc-500">
                  Image alt: {selectedOverride?.imageAlt || `${selectedProduct.name} product image by ${settings.siteName}`}
                </p>
              </div>
            ) : (
              <p className="text-sm text-zinc-500">No product selected.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
