import { useState, useEffect } from 'react'
import axios from 'axios'
import { API_BASE } from '../../config'
import { Send, Mail, Users, Loader2, Check, X, Eye, Upload, Video, Image as ImageIcon } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

interface Subscriber {
    id: string
    email: string
    first_name?: string
    source?: string
    status: 'active' | 'unsubscribed'
    subscribed_at: string
}

interface Product {
    id: string
    name: string
    price: number
    frontImage?: string
    images?: string[]
}

interface Campaign {
    id: string
    subject: string
    status: string
    sent_count: number
    failed_count: number
    created_at: string
}

type RecipientMode = 'newsletter' | 'waitlist' | 'all' | 'selected'

const NEWSLETTER_LOGO_URL = 'https://example.com/email-word-logo.png'
const DEFAULT_TEST_EMAILS = 'manager@example.com, admin@example.com'

export default function NewsletterManager({ token }: { token: string }) {
    const [subscribers, setSubscribers] = useState<Subscriber[]>([])
    const [waitlistMembers, setWaitlistMembers] = useState<any[]>([])
    const [products, setProducts] = useState<Product[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [activeTab, setViewTab] = useState<'subscribers' | 'waitlist'>('subscribers')

    // Compose newsletter state
    const [subject, setSubject] = useState('')
    const [introHeading, setIntroHeading] = useState('')
    const [introDescription, setIntroDescription] = useState('')
    const [selectedProducts, setSelectedProducts] = useState<string[]>([])
    const [ctaText, setCtaText] = useState('EXPLORE COLLECTION')
    const [ctaLink, setCtaLink] = useState('https://example.com/collection')
    const [videoUrl, setVideoUrl] = useState('')
    const [videoThumbnail, setVideoThumbnail] = useState('')
    const [videoTitle, setVideoTitle] = useState('')
    const [sending, setSending] = useState(false)
    const [testingSend, setTestingSend] = useState(false)
    const [uploadingVideo, setUploadingVideo] = useState(false)
    const [uploadingThumbnail, setUploadingThumbnail] = useState(false)
    const [sendResult, setSendResult] = useState<{ sent: number; failed: number } | null>(null)
    const [testSendResult, setTestSendResult] = useState<{ sent: number; failed: number } | null>(null)
    const [showPreview, setShowPreview] = useState(false)
    const [campaigns, setCampaigns] = useState<Campaign[]>([])
    const [recipientMode, setRecipientMode] = useState<RecipientMode>('newsletter')
    const [selectedRecipientEmails, setSelectedRecipientEmails] = useState<string[]>([])
    const [recipientSearch, setRecipientSearch] = useState('')
    const [testEmails, setTestEmails] = useState(DEFAULT_TEST_EMAILS)

    useEffect(() => {
        fetchSubscribers()
        fetchWaitlist()
        fetchProducts()
        fetchCampaigns()
    }, [])

    const fetchWaitlist = async () => {
        try {
            const response = await axios.get(`${API_BASE}/waitlist/admin`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (response.data.success) {
                setWaitlistMembers(response.data.data)
            }
        } catch (err) {
            console.error('Failed to load waitlist members:', err)
        }
    }

    const fetchSubscribers = async () => {
        try {
            const response = await axios.get(`${API_BASE}/newsletter/list`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (response.data.success) {
                setSubscribers(response.data.data)
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to load subscribers')
            if (err.response?.data?.details) {
                console.error('Server error details:', err.response.data.details)
            }
            console.error(err)
        } finally {
            setLoading(false)
        }
    }

    const fetchProducts = async () => {
        try {
            const response = await axios.get(`${API_BASE}/products`)
            if (response.data.success) {
                setProducts(response.data.data)
            }
        } catch (err) {
            console.error('Failed to load products:', err)
        }
    }

    const fetchCampaigns = async () => {
        try {
            const response = await axios.get(`${API_BASE}/newsletter/campaigns`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (response.data.success) {
                setCampaigns(response.data.data)
            }
        } catch (err) {
            console.error('Failed to load campaign history:', err)
        }
    }

    const toggleProduct = (productId: string) => {
        if (selectedProducts.includes(productId)) {
            setSelectedProducts(selectedProducts.filter(id => id !== productId))
        } else if (selectedProducts.length < 4) {
            setSelectedProducts([...selectedProducts, productId])
        }
    }

    const normalizeEmail = (email: string) => email.trim().toLowerCase()

    const activeNewsletterEmails = subscribers
        .filter((subscriber) => subscriber.status === 'active')
        .map((subscriber) => normalizeEmail(subscriber.email))

    const activeWaitlistEmails = waitlistMembers
        .filter((member) => member.active)
        .map((member) => normalizeEmail(member.email))

    const collectedRecipientEmails = Array.from(new Set([...activeNewsletterEmails, ...activeWaitlistEmails])).sort()

    const recipientPickerRows = collectedRecipientEmails.map((email) => {
        const subscriber = subscribers.find((item) => normalizeEmail(item.email) === email && item.status === 'active')
        const waitlistMember = waitlistMembers.find((item) => normalizeEmail(item.email) === email && item.active)
        const sources = [
            subscriber ? 'Newsletter' : null,
            waitlistMember ? 'Waitlist' : null,
        ].filter(Boolean).join(' + ')

        return {
            email,
            name: subscriber?.first_name || waitlistMember?.source || '',
            source: sources || 'Collected',
        }
    })

    const filteredRecipientPickerRows = recipientPickerRows.filter((recipient) => {
        const query = recipientSearch.trim().toLowerCase()
        if (!query) return true
        return (
            recipient.email.includes(query)
            || recipient.name.toLowerCase().includes(query)
            || recipient.source.toLowerCase().includes(query)
        )
    })

    const recipientCount =
        recipientMode === 'newsletter'
            ? activeNewsletterEmails.length
            : recipientMode === 'waitlist'
                ? activeWaitlistEmails.length
                : recipientMode === 'all'
                    ? collectedRecipientEmails.length
                    : selectedRecipientEmails.length

    const recipientLabel =
        recipientMode === 'newsletter'
            ? 'active newsletter subscribers'
            : recipientMode === 'waitlist'
                ? 'active waitlist members'
                : recipientMode === 'all'
                    ? 'collected newsletter + waitlist emails'
                    : 'selected recipients'

    const toggleRecipient = (email: string) => {
        const normalized = normalizeEmail(email)
        setSelectedRecipientEmails((current) =>
            current.includes(normalized)
                ? current.filter((item) => item !== normalized)
                : [...current, normalized].sort()
        )
    }

    const selectVisibleRecipients = () => {
        const visibleEmails = activeTab === 'subscribers' ? activeNewsletterEmails : activeWaitlistEmails
        setRecipientMode('selected')
        setSelectedRecipientEmails((current) => Array.from(new Set([...current, ...visibleEmails])).sort())
    }

    const selectFilteredRecipients = () => {
        setRecipientMode('selected')
        setSelectedRecipientEmails((current) =>
            Array.from(new Set([...current, ...filteredRecipientPickerRows.map((recipient) => recipient.email)])).sort()
        )
    }

    const clearSelectedRecipients = () => {
        setSelectedRecipientEmails([])
    }

    const handleExport = () => {
        const csvContent = "data:text/csv;charset=utf-8,"
            + "Email,First Name,Source,Status,Date\n"
            + subscribers.map(s =>
                `${s.email},${s.first_name || ''},${s.source || ''},${s.status},${new Date(s.subscribed_at).toLocaleDateString()}`
            ).join("\n")

        const encodedUri = encodeURI(csvContent)
        const link = document.createElement("a")
        link.setAttribute("href", encodedUri)
        link.setAttribute("download", "newsletter_subscribers.csv")
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }

    const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        if (file.size > 50 * 1024 * 1024) {
            setError('Video too large. Max 50MB')
            return
        }

        setUploadingVideo(true)
        const formData = new FormData()
        formData.append('file', file)

        try {
            const res = await axios.post(`${API_BASE}/upload/video`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                    Authorization: `Bearer ${token}`
                }
            })
            if (res.data.success) {
                setVideoUrl(res.data.data.url)
            }
        } catch (err) {
            console.error('Video upload failed:', err)
            setError('Failed to upload video')
        } finally {
            setUploadingVideo(false)
        }
    }

    const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setUploadingThumbnail(true)
        const formData = new FormData()
        formData.append('file', file)

        try {
            const res = await axios.post(`${API_BASE}/upload/image`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                    Authorization: `Bearer ${token}`
                }
            })
            if (res.data.success) {
                setVideoThumbnail(res.data.data.url)
            }
        } catch (err) {
            console.error('Thumbnail upload failed:', err)
            setError('Failed to upload thumbnail')
        } finally {
            setUploadingThumbnail(false)
        }
    }

    const buildNewsletterPayload = () => ({
        subject,
        introHeading: introHeading || 'NEW ARRIVALS',
        introDescription: introDescription || 'Check out our latest collection.',
        productIds: selectedProducts,
        ctaText: ctaText || 'EXPLORE COLLECTION',
        ctaLink: ctaLink || 'https://example.com/collection',
        videoUrl,
        videoThumbnail,
        videoTitle,
        recipientMode,
        recipientEmails: recipientMode === 'selected' ? selectedRecipientEmails : undefined,
    })

    const parseTestEmails = () => Array.from(new Set(
        testEmails
            .split(/[,;\n]/)
            .map(normalizeEmail)
            .filter(Boolean)
    ))

    const handleSendNewsletter = async () => {
        if (!subject.trim()) {
            alert('Please enter a subject line')
            return
        }
        if (selectedProducts.length === 0) {
            alert('Please select at least one product')
            return
        }

        if (recipientCount === 0) {
            alert('Select at least one recipient or choose a non-empty audience')
            return
        }

        if (!confirm(`Send newsletter to ${recipientCount} ${recipientLabel}?`)) {
            return
        }

        setSending(true)
        setSendResult(null)

        try {
            const response = await axios.post(`${API_BASE}/newsletter/send`, buildNewsletterPayload(), {
                headers: { Authorization: `Bearer ${token}` }
            })

            if (response.data.success) {
                setSendResult(response.data.data)
                alert(response.data.message)
                await fetchCampaigns()
                // Reset form
                setSubject('')
                setIntroHeading('')
                setIntroDescription('')
                setSelectedProducts([])
                setVideoUrl('')
                setVideoThumbnail('')
                setVideoTitle('')
                setSelectedRecipientEmails([])
                setRecipientMode('newsletter')
            } else {
                alert(response.data.error || 'Failed to send newsletter')
            }
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to send newsletter')
        } finally {
            setSending(false)
        }
    }

    const handleSendTestNewsletter = async () => {
        if (!subject.trim()) {
            alert('Please enter a subject line')
            return
        }
        if (selectedProducts.length === 0) {
            alert('Please select at least one product')
            return
        }

        const recipients = parseTestEmails()
        if (recipients.length === 0) {
            alert('Add at least one test email')
            return
        }
        if (recipients.length > 5) {
            alert('Test send is limited to 5 recipients')
            return
        }

        if (!confirm(`Send TEST newsletter only to ${recipients.join(', ')}?`)) {
            return
        }

        setTestingSend(true)
        setTestSendResult(null)

        try {
            const response = await axios.post(`${API_BASE}/newsletter/test-send`, {
                ...buildNewsletterPayload(),
                testRecipientEmails: recipients,
            }, {
                headers: { Authorization: `Bearer ${token}` }
            })

            if (response.data.success) {
                setTestSendResult(response.data.data)
                alert(response.data.message)
            } else {
                alert(response.data.error || 'Failed to send test newsletter')
            }
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to send test newsletter')
        } finally {
            setTestingSend(false)
        }
    }

    const handleOpenPreview = () => {
        if (!subject.trim()) {
            alert('Please enter a subject line')
            return
        }
        if (selectedProducts.length === 0) {
            alert('Please select at least one product')
            return
        }
        if (recipientCount === 0) {
            alert('Select at least one recipient or choose a non-empty audience')
            return
        }
        setShowPreview(true)
    }

    const getSelectedProductsData = () => {
        return products.filter(p => selectedProducts.includes(p.id))
    }

    if (loading) return <div className="p-8 text-center text-gray-400">Loading...</div>

    const activeCount = activeNewsletterEmails.length

    return (
        <div className="space-y-6">
            {/* Compose Newsletter Section */}
            <div className="bg-zinc-900 p-6 border border-zinc-800">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                        <Send size={24} />
                        Newsletter Builder
                    </h2>
                    <span className="bg-green-500/20 text-green-400 px-3 py-1 text-sm rounded">
                        <Users size={14} className="inline mr-1" />
                        {activeCount} active subscribers
                    </span>
                </div>

                <div className="space-y-6">
                    {/* Subject Line */}
                    <div>
                        <label className="block text-sm text-gray-400 mb-2">Subject Line *</label>
                        <input
                            type="text"
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            placeholder="e.g., New Collection Drop"
                            className="w-full bg-zinc-800 border border-zinc-700 rounded px-4 py-3 text-white focus:outline-none focus:border-white"
                        />
                    </div>

                    {/* Intro Section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Intro Heading</label>
                            <input
                                type="text"
                                value={introHeading}
                                onChange={(e) => setIntroHeading(e.target.value)}
                                placeholder="THE NEW STANDARD"
                                className="w-full bg-zinc-800 border border-zinc-700 rounded px-4 py-3 text-white focus:outline-none focus:border-white"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Intro Description</label>
                            <input
                                type="text"
                                value={introDescription}
                                onChange={(e) => setIntroDescription(e.target.value)}
                                placeholder="Premium streetwear essentials are here."
                                className="w-full bg-zinc-800 border border-zinc-700 rounded px-4 py-3 text-white focus:outline-none focus:border-white"
                            />
                        </div>
                    </div>

                    {/* Audience Selector */}
                    <div className="border border-zinc-800 bg-black/50 p-4 rounded-lg">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
                            <div>
                                <label className="block text-sm text-gray-300 font-bold uppercase tracking-wider">
                                    Audience
                                </label>
                                <p className="text-xs text-zinc-500 mt-1">
                                    Send to everyone collected, only waitlist, only newsletter, or hand-picked emails.
                                </p>
                            </div>
                            <div className="text-sm text-green-400">
                                {recipientCount} {recipientLabel}
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            {[
                                { value: 'newsletter' as const, label: 'Newsletter', count: activeNewsletterEmails.length },
                                { value: 'waitlist' as const, label: 'Waitlist', count: activeWaitlistEmails.length },
                                { value: 'all' as const, label: 'All Collected', count: collectedRecipientEmails.length },
                                { value: 'selected' as const, label: 'Selected Only', count: selectedRecipientEmails.length },
                            ].map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => setRecipientMode(option.value)}
                                    className={`border px-4 py-3 text-left rounded transition-colors ${recipientMode === option.value
                                        ? 'border-white bg-white text-black'
                                        : 'border-zinc-700 bg-zinc-900 text-white hover:border-zinc-500'
                                        }`}
                                >
                                    <div className="text-sm font-bold">{option.label}</div>
                                    <div className={`text-xs mt-1 ${recipientMode === option.value ? 'text-zinc-700' : 'text-zinc-500'}`}>
                                        {option.count} recipients
                                    </div>
                                </button>
                            ))}
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={selectVisibleRecipients}
                                className="px-3 py-2 text-xs font-bold uppercase tracking-[0.16em] bg-zinc-800 text-white hover:bg-zinc-700"
                            >
                                Add all visible {activeTab}
                            </button>
                            <button
                                type="button"
                                onClick={clearSelectedRecipients}
                                disabled={selectedRecipientEmails.length === 0}
                                className="px-3 py-2 text-xs font-bold uppercase tracking-[0.16em] bg-zinc-900 text-zinc-400 hover:text-white disabled:opacity-40"
                            >
                                Clear selected
                            </button>
                            {selectedRecipientEmails.length > 0 && (
                                <span className="px-3 py-2 text-xs text-zinc-400">
                                    Selected: {selectedRecipientEmails.slice(0, 4).join(', ')}
                                    {selectedRecipientEmails.length > 4 ? ` +${selectedRecipientEmails.length - 4} more` : ''}
                                </span>
                            )}
                        </div>
                        {recipientMode === 'selected' && (
                            <div className="mt-5 border border-zinc-800 bg-zinc-950/80 rounded-lg p-4">
                                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-3">
                                    <div>
                                        <p className="text-sm font-bold text-white uppercase tracking-[0.16em]">Pick Individual Recipients</p>
                                        <p className="text-xs text-zinc-500 mt-1">
                                            Check exactly who should receive this finished newsletter. This is separate from Send Test Only.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={selectFilteredRecipients}
                                        disabled={filteredRecipientPickerRows.length === 0}
                                        className="px-3 py-2 text-xs font-bold uppercase tracking-[0.16em] bg-zinc-800 text-white hover:bg-zinc-700 disabled:opacity-40"
                                    >
                                        Select Filtered
                                    </button>
                                </div>
                                <input
                                    type="search"
                                    value={recipientSearch}
                                    onChange={(e) => setRecipientSearch(e.target.value)}
                                    placeholder="Search email, name, newsletter, or waitlist"
                                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-white"
                                />
                                <div className="mt-3 max-h-56 overflow-y-auto border border-zinc-800 divide-y divide-zinc-800">
                                    {filteredRecipientPickerRows.map((recipient) => {
                                        const checked = selectedRecipientEmails.includes(recipient.email)
                                        return (
                                            <label
                                                key={recipient.email}
                                                className={`flex cursor-pointer items-center gap-3 px-3 py-3 text-sm transition-colors ${checked ? 'bg-white text-black' : 'bg-zinc-950 text-zinc-200 hover:bg-zinc-900'}`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => toggleRecipient(recipient.email)}
                                                    className="h-4 w-4 accent-white"
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate font-medium">{recipient.email}</span>
                                                    <span className={`block truncate text-xs ${checked ? 'text-zinc-700' : 'text-zinc-500'}`}>
                                                        {recipient.name ? `${recipient.name} - ` : ''}{recipient.source}
                                                    </span>
                                                </span>
                                            </label>
                                        )
                                    })}
                                    {filteredRecipientPickerRows.length === 0 && (
                                        <div className="px-3 py-6 text-center text-sm text-zinc-500">
                                            No matching active newsletter or waitlist recipients.
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Video Content (Optional) */}
                    <div className="border border-zinc-800 bg-black/50 p-4 rounded-lg">
                        <label className="block text-sm text-gray-400 mb-4 font-bold uppercase tracking-wider">
                            Video Content (Optional)
                        </label>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm text-gray-400 mb-2">Video File or URL</label>
                                <div className="flex gap-2">
                                    <input
                                        type="url"
                                        value={videoUrl}
                                        onChange={(e) => setVideoUrl(e.target.value)}
                                        placeholder="https://... or upload below"
                                        className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-4 py-3 text-white focus:outline-none focus:border-white"
                                    />
                                    <label className="cursor-pointer bg-zinc-700 hover:bg-zinc-600 px-4 flex items-center justify-center rounded transition-colors group">
                                        {uploadingVideo ? (
                                            <Loader2 size={18} className="animate-spin" />
                                        ) : (
                                            <Video size={18} className="group-hover:scale-110 transition-transform" />
                                        )}
                                        <input
                                            type="file"
                                            className="hidden"
                                            accept="video/*"
                                            onChange={handleVideoUpload}
                                            disabled={uploadingVideo}
                                        />
                                    </label>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm text-gray-400 mb-2">Thumbnail or GIF Preview (Square or 16:9)</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="url"
                                            value={videoThumbnail}
                                            onChange={(e) => setVideoThumbnail(e.target.value)}
                                            placeholder="https://..."
                                            className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-4 py-3 text-white focus:outline-none focus:border-white text-sm"
                                        />
                                        <label className="cursor-pointer bg-zinc-700 hover:bg-zinc-600 px-4 flex items-center justify-center rounded transition-colors group">
                                            {uploadingThumbnail ? (
                                                <Loader2 size={18} className="animate-spin" />
                                            ) : (
                                                <ImageIcon size={18} className="group-hover:scale-110 transition-transform" />
                                            )}
                                            <input
                                                type="file"
                                                className="hidden"
                                                accept="image/*"
                                                onChange={handleThumbnailUpload}
                                                disabled={uploadingThumbnail}
                                            />
                                        </label>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm text-gray-400 mb-2">Video Title</label>
                                    <input
                                        type="text"
                                        value={videoTitle}
                                        onChange={(e) => setVideoTitle(e.target.value)}
                                        placeholder="Watch Exclusive Content"
                                        className="w-full bg-zinc-800 border border-zinc-700 rounded px-4 py-3 text-white focus:outline-none focus:border-white"
                                    />
                                </div>
                            </div>
                            {videoUrl && (
                                <div className="text-xs text-zinc-500 bg-zinc-900/50 p-2 rounded flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                                    <span className="truncate">Attached: {videoUrl}</span>
                                    <button onClick={() => setVideoUrl('')} className="ml-auto hover:text-white transition-colors">
                                        <X size={14} />
                                    </button>
                                </div>
                            )}
                            <p className="text-xs text-zinc-500 leading-relaxed">
                                Email clients do not reliably play embedded video. The sent newsletter uses a clickable thumbnail or animated GIF plus a WATCH NOW link; use Send Test Only to verify Gmail/Hotmail before the real campaign.
                            </p>
                        </div>
                    </div>

                    {/* Product Selector */}
                    <div>
                        <label className="block text-sm text-gray-400 mb-2">
                            Select Products (click to toggle, max 4) *
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                            {products.map((product) => {
                                const isSelected = selectedProducts.includes(product.id)
                                const imageUrl = product.frontImage || product.images?.[0] || ''
                                return (
                                    <button
                                        key={product.id}
                                        onClick={() => toggleProduct(product.id)}
                                        disabled={!isSelected && selectedProducts.length >= 4}
                                        className={`relative p-2 border-2 rounded transition-all text-left ${isSelected
                                            ? 'border-green-500 bg-green-500/10'
                                            : 'border-zinc-700 hover:border-zinc-500 disabled:opacity-40 disabled:cursor-not-allowed'
                                            }`}
                                    >
                                        {isSelected && (
                                            <div className="absolute top-1 right-1 bg-green-500 rounded-full p-0.5">
                                                <Check size={12} className="text-white" />
                                            </div>
                                        )}
                                        {imageUrl ? (
                                            <img
                                                src={imageUrl}
                                                alt={product.name}
                                                className="w-full aspect-square object-cover rounded mb-2"
                                            />
                                        ) : (
                                            <div className="w-full aspect-square bg-zinc-800 rounded mb-2 flex items-center justify-center">
                                                <span className="text-gray-500 text-xs">No Image</span>
                                            </div>
                                        )}
                                        <p className="text-xs font-medium text-white truncate">{product.name}</p>
                                        <p className="text-xs text-gray-400">${product.price}</p>
                                    </button>
                                )
                            })}
                        </div>
                        {selectedProducts.length > 0 && (
                            <p className="text-sm text-green-400 mt-2">
                                {selectedProducts.length} product{selectedProducts.length > 1 ? 's' : ''} selected
                            </p>
                        )}
                    </div>

                    {/* CTA Button Settings */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Button Text</label>
                            <input
                                type="text"
                                value={ctaText}
                                onChange={(e) => setCtaText(e.target.value)}
                                placeholder="EXPLORE COLLECTION"
                                className="w-full bg-zinc-800 border border-zinc-700 rounded px-4 py-3 text-white focus:outline-none focus:border-white"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Button Link</label>
                            <input
                                type="url"
                                value={ctaLink}
                                onChange={(e) => setCtaLink(e.target.value)}
                                placeholder="https://example.com/collection"
                                className="w-full bg-zinc-800 border border-zinc-700 rounded px-4 py-3 text-white focus:outline-none focus:border-white"
                            />
                        </div>
                    </div>

                    {/* Safe Test Send */}
                    <div className="border border-zinc-800 bg-black/50 p-4 rounded-lg">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-3">
                            <div>
                                <label className="block text-sm text-gray-300 font-bold uppercase tracking-wider">
                                    Test Send Only
                                </label>
                                <p className="text-xs text-zinc-500 mt-1">
                                    Sends the real newsletter email to these addresses only. It ignores the selected audience.
                                </p>
                            </div>
                            <span className="text-xs text-zinc-500">Max 5 emails</span>
                        </div>
                        <textarea
                            value={testEmails}
                            onChange={(e) => setTestEmails(e.target.value)}
                            placeholder="manager@example.com, admin@example.com"
                            rows={2}
                            className="w-full bg-zinc-800 border border-zinc-700 rounded px-4 py-3 text-white focus:outline-none focus:border-white"
                        />
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col md:flex-row gap-4">
                        <button
                            onClick={handleOpenPreview}
                            disabled={sending || testingSend || !subject.trim() || selectedProducts.length === 0 || recipientCount === 0}
                            className="flex-1 bg-zinc-700 text-white py-4 font-bold hover:bg-zinc-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            <Eye size={20} />
                            Preview Email
                        </button>
                        <button
                            onClick={handleSendTestNewsletter}
                            disabled={testingSend || sending || !subject.trim() || selectedProducts.length === 0}
                            className="flex-1 bg-emerald-700 text-white py-4 font-bold hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {testingSend ? (
                                <>
                                    <Loader2 size={20} className="animate-spin" />
                                    Sending Test...
                                </>
                            ) : (
                                <>
                                    <Send size={20} />
                                    Send Test Only
                                </>
                            )}
                        </button>
                        <button
                            onClick={handleSendNewsletter}
                            disabled={sending || testingSend || !subject.trim() || selectedProducts.length === 0 || recipientCount === 0}
                            className="flex-1 bg-white text-black py-4 font-bold hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {sending ? (
                                <>
                                    <Loader2 size={20} className="animate-spin" />
                                    Sending...
                                </>
                            ) : (
                                <>
                                    <Mail size={20} />
                                    Send to {recipientCount}
                                </>
                            )}
                        </button>
                    </div>

                    {sendResult && (
                        <div className="bg-green-500/20 border border-green-500/50 p-4 rounded text-center">
                            <span className="text-green-400">
                                Sent to {sendResult.sent} recipients
                                {sendResult.failed > 0 && ` (${sendResult.failed} failed)`}
                            </span>
                        </div>
                    )}

                    {testSendResult && (
                        <div className="bg-emerald-500/20 border border-emerald-500/50 p-4 rounded text-center">
                            <span className="text-emerald-300">
                                Test sent to {testSendResult.sent} recipient{testSendResult.sent === 1 ? '' : 's'}
                                {testSendResult.failed > 0 && ` (${testSendResult.failed} failed)`}
                            </span>
                        </div>
                    )}
                </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold">Campaign History</h3>
                    <span className="text-sm text-gray-500">Last {campaigns.length} campaigns</span>
                </div>
                {campaigns.length === 0 ? (
                    <div className="text-sm text-gray-500">No campaigns have been sent yet.</div>
                ) : (
                    <div className="space-y-3">
                        {campaigns.map((campaign) => (
                            <div key={campaign.id} className="border border-zinc-800 rounded-lg px-4 py-3 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium text-white">{campaign.subject}</div>
                                    <div className="text-xs text-gray-500">
                                        {new Date(campaign.created_at).toLocaleString()}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-sm text-white">
                                        {campaign.sent_count || 0} sent
                                        {campaign.failed_count > 0 && ` / ${campaign.failed_count} failed`}
                                    </div>
                                    <div className={`text-xs uppercase tracking-[0.2em] ${campaign.status === 'completed' ? 'text-green-400' : 'text-yellow-400'}`}>
                                        {campaign.status}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Subscribers List */}
            <div className="bg-zinc-900 border border-zinc-800">
                <div className="flex justify-between items-center p-6 border-b border-zinc-800">
                    <div className="flex gap-4">
                        <button
                            onClick={() => setViewTab('subscribers')}
                            className={`pb-4 px-2 font-bold transition-all border-b-2 ${activeTab === 'subscribers' ? 'text-white border-white' : 'text-gray-500 border-transparent hover:text-gray-300'}`}
                        >
                            Newsletter ({subscribers.length})
                        </button>
                        <button
                            onClick={() => setViewTab('waitlist')}
                            className={`pb-4 px-2 font-bold transition-all border-b-2 ${activeTab === 'waitlist' ? 'text-white border-white' : 'text-gray-500 border-transparent hover:text-gray-300'}`}
                        >
                            Waitlist ({waitlistMembers.length})
                        </button>
                    </div>
                    <button
                        onClick={handleExport}
                        className="px-4 py-2 bg-zinc-700 text-white text-sm hover:bg-zinc-600"
                    >
                        Export CSV
                    </button>
                </div>

                <div className="p-6">
                    {error && <div className="text-red-500 mb-4">{error}</div>}

                    <div className="overflow-x-auto">
                        {activeTab === 'subscribers' ? (
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-zinc-800 text-gray-400 text-sm">
                                        <th className="p-3">Select</th>
                                        <th className="p-3">Email</th>
                                        <th className="p-3">Name</th>
                                        <th className="p-3">Status</th>
                                        <th className="p-3">Date</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-800">
                                    {subscribers.map((sub) => (
                                        <tr key={sub.id} className="hover:bg-zinc-800/50">
                                            <td className="p-3">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedRecipientEmails.includes(normalizeEmail(sub.email))}
                                                    disabled={sub.status !== 'active'}
                                                    onChange={() => {
                                                        setRecipientMode('selected')
                                                        toggleRecipient(sub.email)
                                                    }}
                                                    className="h-4 w-4 accent-white disabled:opacity-30"
                                                    aria-label={`Select ${sub.email}`}
                                                />
                                            </td>
                                            <td className="p-3 text-white">{sub.email}</td>
                                            <td className="p-3 text-gray-300">{sub.first_name || '-'}</td>
                                            <td className="p-3">
                                                <span className={`px-2 py-1 rounded text-xs ${sub.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                                                    }`}>
                                                    {sub.status.toUpperCase()}
                                                </span>
                                            </td>
                                            <td className="p-3 text-gray-400">{new Date(sub.subscribed_at).toLocaleDateString()}</td>
                                        </tr>
                                    ))}
                                    {subscribers.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="p-8 text-center text-gray-500">No subscribers yet</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        ) : (
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-zinc-800 text-gray-400 text-sm">
                                        <th className="p-3">Select</th>
                                        <th className="p-3">Email</th>
                                        <th className="p-3">Source</th>
                                        <th className="p-3">Status</th>
                                        <th className="p-3">Joined Date</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-800">
                                    {waitlistMembers.map((member) => (
                                        <tr key={member.id} className="hover:bg-zinc-800/50">
                                            <td className="p-3">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedRecipientEmails.includes(normalizeEmail(member.email))}
                                                    disabled={!member.active}
                                                    onChange={() => {
                                                        setRecipientMode('selected')
                                                        toggleRecipient(member.email)
                                                    }}
                                                    className="h-4 w-4 accent-white disabled:opacity-30"
                                                    aria-label={`Select ${member.email}`}
                                                />
                                            </td>
                                            <td className="p-3 text-white">{member.email}</td>
                                            <td className="p-3 text-gray-300 uppercase text-xs tracking-wider">{member.source || 'website'}</td>
                                            <td className="p-3">
                                                <span className={`px-2 py-1 rounded text-xs ${member.active ? 'bg-blue-500/20 text-blue-400' : 'bg-gray-500/20 text-gray-400'
                                                    }`}>
                                                    {member.active ? 'PENDING' : 'NOTIFIED'}
                                                </span>
                                            </td>
                                            <td className="p-3 text-gray-400">{new Date(member.joined_at).toLocaleDateString()}</td>
                                        </tr>
                                    ))}
                                    {waitlistMembers.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="p-8 text-center text-gray-500">No waitlist entries yet</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* Preview Modal */}
                <AnimatePresence>
                    {showPreview && (
                        <>
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="fixed inset-0 bg-black/90 z-50"
                                onClick={() => setShowPreview(false)}
                            />
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
                                onClick={() => setShowPreview(false)}
                            >
                                <div
                                    className="bg-zinc-900 w-full max-w-4xl max-h-[90vh] overflow-y-auto my-4"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    {/* Preview Header */}
                                    <div className="sticky top-0 bg-zinc-900 border-b border-zinc-800 p-4 flex items-center justify-between z-10">
                                        <div>
                                            <h3 className="text-lg font-bold text-white">Email Preview</h3>
                                            <p className="text-sm text-gray-400">Subject: {subject}</p>
                                            <p className="text-xs text-green-400 mt-1">Audience: {recipientCount} {recipientLabel}</p>
                                            <p className="text-xs text-zinc-500 mt-1">Browser approximation. Send Test Only shows the real inbox result.</p>
                                        </div>
                                        <button
                                            onClick={() => setShowPreview(false)}
                                            className="text-gray-400 hover:text-white"
                                        >
                                            <X size={24} />
                                        </button>
                                    </div>

                                    {/* Email Preview Content */}
                                    <div className="p-6" style={{ backgroundColor: '#000' }}>
                                        <div style={{ maxWidth: '720px', margin: '0 auto', padding: '40px 20px', fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif' }}>
                                            {/* Logo */}
                                            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                                                <img
                                                    src={NEWSLETTER_LOGO_URL}
                                                    alt="RESILIENT"
                                                    style={{ display: 'block', margin: '0 auto', width: '276px', maxWidth: '80%', height: 'auto' }}
                                                />
                                            </div>

                                            <div style={{ position: 'relative', background: '#050505', border: '1px solid #303034', padding: '28px 20px', textAlign: 'center', marginBottom: '28px' }}>
                                                <span style={{ position: 'absolute', top: '-1px', left: '24px', width: '64px', height: '2px', background: '#fff' }} />
                                                <span style={{ position: 'absolute', top: '-1px', right: '24px', width: '64px', height: '2px', background: '#fff' }} />
                                                <span style={{ position: 'absolute', bottom: '-1px', left: '24px', width: '64px', height: '2px', background: '#fff' }} />
                                                <span style={{ position: 'absolute', bottom: '-1px', right: '24px', width: '64px', height: '2px', background: '#fff' }} />
                                                <p style={{ margin: '0 0 10px 0', color: '#a1a1aa', fontSize: '11px', fontWeight: 800, letterSpacing: '0.22em', textTransform: 'uppercase' }}>
                                                    RESILIENT Dispatch
                                                </p>
                                                <h2 style={{ margin: 0, color: '#fff', fontSize: '28px', fontWeight: 900 }}>
                                                    {subject}
                                                </h2>
                                            </div>

                                            {/* Intro */}
                                            <h2 style={{ fontSize: '24px', fontWeight: 900, marginBottom: '16px', textAlign: 'center', letterSpacing: '2px', color: '#fff' }}>
                                                {introHeading || 'NEW ARRIVALS'}
                                            </h2>
                                            <p style={{ color: '#a1a1aa', lineHeight: 1.6, textAlign: 'center', marginBottom: '32px', fontSize: '16px' }}>
                                                {introDescription || 'Check out our latest collection.'}
                                            </p>

                                            {/* Video Section */}
                                            {videoUrl && (
                                                <div style={{ marginBottom: '40px', textAlign: 'center' }}>
                                                    <a href={videoUrl} target="_blank" rel="noreferrer" style={{ position: 'relative', display: 'inline-block', width: '100%', maxWidth: '600px', textDecoration: 'none' }}>
                                                        <img
                                                            src={videoThumbnail || 'https://via.placeholder.com/600x338?text=Video'}
                                                            alt={videoTitle || 'Watch Exclusive Content'}
                                                            style={{ width: '100%', height: 'auto', display: 'block', border: '2px solid #333' }}
                                                        />
                                                        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '60px', height: '60px', background: 'rgba(255, 255, 255, 0.9)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                            <div style={{ borderTop: '12px solid transparent', borderBottom: '12px solid transparent', borderLeft: '20px solid #000', marginLeft: '4px' }}></div>
                                                        </div>
                                                    </a>
                                                    <p style={{ color: '#fff', fontWeight: 'bold', marginTop: '12px', fontSize: '16px', letterSpacing: '1px' }}>
                                                        {videoTitle || 'Watch Exclusive Content'}
                                                    </p>
                                                    <p style={{ color: '#a1a1aa', fontSize: '13px', lineHeight: 1.5, margin: '6px 0 0 0' }}>
                                                        Tap the image or button to watch in your browser.
                                                    </p>
                                                    <a href={videoUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', background: '#fff', color: '#000', padding: '10px 24px', fontWeight: 'bold', fontSize: '12px', letterSpacing: '1px', marginTop: '8px', textDecoration: 'none' }}>
                                                        WATCH NOW
                                                    </a>
                                                </div>
                                            )}

                                            {/* Products Grid */}
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px', marginBottom: '40px' }}>
                                                {getSelectedProductsData().map((product) => (
                                                    <div key={product.id} style={{ background: '#111', padding: '15px', border: '1px solid #333', textAlign: 'center' }}>
                                                        <img
                                                            src={product.frontImage || product.images?.[0] || 'https://example.com/logo-icon.png'}
                                                            alt={product.name}
                                                            style={{ width: '100%', height: 'auto', marginBottom: '15px', display: 'block' }}
                                                        />
                                                        <h3 style={{ fontSize: '14px', margin: '0 0 5px 0', color: '#fff', letterSpacing: '1px', textTransform: 'uppercase' }}>
                                                            {product.name}
                                                        </h3>
                                                        <p style={{ color: '#71717a', fontSize: '14px', margin: '0 0 15px 0' }}>
                                                            ${product.price}
                                                        </p>
                                                        <div style={{ background: '#fff', color: '#000', padding: '10px', fontWeight: 'bold', fontSize: '12px', letterSpacing: '1px' }}>
                                                            SHOP NOW
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* CTA Button */}
                                            <div style={{ textAlign: 'center' }}>
                                                <div style={{ display: 'inline-block', border: '1px solid #fff', color: '#fff', padding: '14px 40px', fontWeight: 'bold', fontSize: '14px', letterSpacing: '2px' }}>
                                                    {ctaText || 'EXPLORE COLLECTION'}
                                                </div>
                                            </div>

                                            {/* Footer */}
                                            <div style={{ textAlign: 'center', marginTop: '40px', paddingTop: '32px', borderTop: '1px solid #27272a' }}>
                                                <p style={{ color: '#71717a', fontSize: '14px', margin: 0 }}>
                                                    You're receiving this because you subscribed to RESILIENT updates.
                                                </p>
                                                <p style={{ color: '#52525b', fontSize: '12px', marginTop: '16px' }}>
                                                    Copyright 2026 RESILIENT. All rights reserved.<br />
                                                    <span style={{ color: '#52525b' }}>Unsubscribe</span>
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="sticky bottom-0 bg-zinc-900 border-t border-zinc-800 p-4 flex gap-4">
                                        <button
                                            onClick={() => setShowPreview(false)}
                                            className="flex-1 bg-zinc-700 text-white py-3 font-bold hover:bg-zinc-600"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={() => {
                                                setShowPreview(false)
                                                handleSendNewsletter()
                                            }}
                                            disabled={sending || testingSend}
                                            className="flex-1 bg-green-600 text-white py-3 font-bold hover:bg-green-500 disabled:opacity-50 flex items-center justify-center gap-2"
                                        >
                                            {sending ? (
                                                <>
                                                    <Loader2 size={18} className="animate-spin" />
                                                    Sending...
                                                </>
                                            ) : (
                                                <>
                                                    <Check size={18} />
                                                    Yes, Send to {recipientCount} Recipients
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        </>
                    )}
                </AnimatePresence>
            </div>
        </div>
    )
}
