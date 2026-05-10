import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { Plus, Trash2, ToggleLeft, ToggleRight, Percent, DollarSign, Loader2, Truck, Gift, Megaphone, Save } from 'lucide-react'
import { API_BASE } from '../../config'

type DiscountType = 'percentage' | 'fixed' | 'free_shipping' | 'buy_x_get_y'
type DiscountScopeType = 'all' | 'categories' | 'products'

interface DiscountScopeConfig {
    type: DiscountScopeType
    categories: string[]
    productIds: string[]
}

interface BuyXGetYRuleConfig {
    buyQuantity: number
    getQuantity: number
    getPercentOff: number
    minEligibleQuantity: number
    scope: DiscountScopeConfig
}

interface DiscountCode {
    id: string
    code: string
    type: DiscountType
    amount: number
    min_order_amount: number
    max_uses: number | null
    used_count: number
    expires_at: string | null
    active: number
    rule_config?: string | null
    created_at: string
}

interface PromoBannerSettings {
    enabled: boolean
    headline: string
    footerText: string
    selectedDiscountIds: string[]
    backgroundColor: string
    textColor: string
    accentColor: string
}

interface PromoBannerDiscountOption {
    id: string
    code: string
    type: DiscountType
    active: number
    isCurrentlyValid: boolean
    description: string
    label: string
    expiresAt: string | null
    maxUses: number | null
    usedCount: number
}

interface ProductOption {
    id: string
    name: string
    category: string
}

interface Props {
    token: string
}

const BUY_GET_PRESETS = [
    {
        label: 'BG30',
        description: 'Buy 1, get 1 at 30% off',
        code: 'BG30',
        buyQuantity: 1,
        getQuantity: 1,
        getPercentOff: 30,
        minEligibleQuantity: 2,
    },
    {
        label: 'BG50',
        description: 'Buy 2, get 1 at 50% off',
        code: 'BG50',
        buyQuantity: 2,
        getQuantity: 1,
        getPercentOff: 50,
        minEligibleQuantity: 3,
    },
    {
        label: '1FREE',
        description: 'Buy 3, get 1 free',
        code: '1FREE',
        buyQuantity: 3,
        getQuantity: 1,
        getPercentOff: 100,
        minEligibleQuantity: 4,
    },
]

const DEFAULT_PROMO_BANNER_SETTINGS: PromoBannerSettings = {
    enabled: false,
    headline: "TODAY'S LIMITED TIME OFFER",
    footerText: '',
    selectedDiscountIds: [],
    backgroundColor: '#b80000',
    textColor: '#ffffff',
    accentColor: '#ffffff',
}

function parseRuleConfig(discount: DiscountCode): BuyXGetYRuleConfig | null {
    if (!discount.rule_config) return null

    try {
        const parsed = JSON.parse(discount.rule_config)
        return parsed && typeof parsed === 'object' ? parsed : null
    } catch {
        return null
    }
}

function toggleArrayValue(values: string[], value: string) {
    return values.includes(value)
        ? values.filter((entry) => entry !== value)
        : [...values, value]
}

export default function DiscountManager({ token }: Props) {
    const [discounts, setDiscounts] = useState<DiscountCode[]>([])
    const [products, setProducts] = useState<ProductOption[]>([])
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [bannerSaving, setBannerSaving] = useState(false)
    const [bannerMessage, setBannerMessage] = useState('')
    const [bannerSettings, setBannerSettings] = useState<PromoBannerSettings>(DEFAULT_PROMO_BANNER_SETTINGS)
    const [bannerDiscounts, setBannerDiscounts] = useState<PromoBannerDiscountOption[]>([])

    // Form state
    const [showForm, setShowForm] = useState(false)
    const [code, setCode] = useState('')
    const [type, setType] = useState<DiscountType>('percentage')
    const [amount, setAmount] = useState('')
    const [minOrder, setMinOrder] = useState('')
    const [maxUses, setMaxUses] = useState('')
    const [expiresAt, setExpiresAt] = useState('')
    const [buyQuantity, setBuyQuantity] = useState('1')
    const [getQuantity, setGetQuantity] = useState('1')
    const [getPercentOff, setGetPercentOff] = useState('30')
    const [minEligibleQuantity, setMinEligibleQuantity] = useState('2')
    const [scopeType, setScopeType] = useState<DiscountScopeType>('all')
    const [selectedCategories, setSelectedCategories] = useState<string[]>([])
    const [selectedProductIds, setSelectedProductIds] = useState<string[]>([])

    useEffect(() => {
        fetchDiscounts()
        fetchProducts()
        fetchBannerSettings()
    }, [])

    const fetchDiscounts = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/discounts/admin`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setDiscounts(res.data.data)
            }
        } catch (err) {
            console.error('Failed to fetch discounts:', err)
        } finally {
            setLoading(false)
        }
    }

    const fetchProducts = async () => {
        try {
            const res = await axios.get(`${API_BASE}/products`)
            if (res.data.success) {
                setProducts(res.data.data.map((product: any) => ({
                    id: product.id,
                    name: product.name,
                    category: product.category,
                })))
            }
        } catch (err) {
            console.error('Failed to fetch products for discount scopes:', err)
        }
    }

    const fetchBannerSettings = async () => {
        try {
            const res = await axios.get(`${API_BASE}/discounts/admin/banner`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setBannerSettings({
                    ...DEFAULT_PROMO_BANNER_SETTINGS,
                    ...res.data.data.settings,
                })
                setBannerDiscounts(res.data.data.discounts || [])
            }
        } catch (err) {
            console.error('Failed to fetch promo banner settings:', err)
        }
    }

    const categories = Array.from(new Set(products.map((product) => product.category).filter(Boolean))).sort()
    const selectedBannerDiscounts = bannerDiscounts.filter((discount) => bannerSettings.selectedDiscountIds.includes(discount.id))

    const generateCode = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
        let result = ''
        for (let i = 0; i < 8; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length))
        }
        setCode(result)
    }

    const applyPreset = (preset: typeof BUY_GET_PRESETS[number]) => {
        setShowForm(true)
        setCode(preset.code)
        setType('buy_x_get_y')
        setAmount('')
        setBuyQuantity(String(preset.buyQuantity))
        setGetQuantity(String(preset.getQuantity))
        setGetPercentOff(String(preset.getPercentOff))
        setMinEligibleQuantity(String(preset.minEligibleQuantity))
        setScopeType('all')
        setSelectedCategories([])
        setSelectedProductIds([])
    }

    const buildRuleConfig = (): BuyXGetYRuleConfig => ({
        buyQuantity: parseInt(buyQuantity),
        getQuantity: parseInt(getQuantity),
        getPercentOff: parseInt(getPercentOff),
        minEligibleQuantity: parseInt(minEligibleQuantity),
        scope: {
            type: scopeType,
            categories: scopeType === 'categories' ? selectedCategories : [],
            productIds: scopeType === 'products' ? selectedProductIds : [],
        },
    })

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!code || (type !== 'free_shipping' && type !== 'buy_x_get_y' && !amount)) return
        if (type === 'buy_x_get_y' && scopeType === 'categories' && selectedCategories.length === 0) {
            alert('Select at least one category for this promo scope.')
            return
        }
        if (type === 'buy_x_get_y' && scopeType === 'products' && selectedProductIds.length === 0) {
            alert('Select at least one product for this promo scope.')
            return
        }

        try {
            setSaving(true)
            const ruleConfig = type === 'buy_x_get_y' ? buildRuleConfig() : null
            const res = await axios.post(`${API_BASE}/discounts/admin`, {
                code: code.toUpperCase(),
                type,
                amount: type === 'percentage'
                    ? parseInt(amount)
                    : type === 'fixed'
                        ? parseInt(amount) * 100
                        : type === 'buy_x_get_y'
                            ? ruleConfig?.getPercentOff
                            : 0,
                ruleConfig,
                minOrderAmount: minOrder ? parseInt(minOrder) * 100 : 0,
                maxUses: maxUses ? parseInt(maxUses) : null,
                expiresAt: expiresAt || null,
            }, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setShowForm(false)
                resetForm()
                fetchDiscounts()
                fetchBannerSettings()
            }
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to create discount')
        } finally {
            setSaving(false)
        }
    }

    const resetForm = () => {
        setCode('')
        setType('percentage')
        setAmount('')
        setMinOrder('')
        setMaxUses('')
        setExpiresAt('')
        setBuyQuantity('1')
        setGetQuantity('1')
        setGetPercentOff('30')
        setMinEligibleQuantity('2')
        setScopeType('all')
        setSelectedCategories([])
        setSelectedProductIds([])
    }

    const toggleDiscount = async (id: string) => {
        try {
            await axios.put(`${API_BASE}/discounts/admin/${id}/toggle`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            })
            fetchDiscounts()
            fetchBannerSettings()
        } catch (err) {
            alert('Failed to toggle discount')
        }
    }

    const deleteDiscount = async (id: string) => {
        if (!confirm('Delete this discount code?')) return
        try {
            await axios.delete(`${API_BASE}/discounts/admin/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            fetchDiscounts()
            fetchBannerSettings()
        } catch (err) {
            alert('Failed to delete discount')
        }
    }

    const updateBannerField = <K extends keyof PromoBannerSettings>(key: K, value: PromoBannerSettings[K]) => {
        setBannerMessage('')
        setBannerSettings((current) => ({ ...current, [key]: value }))
    }

    const toggleBannerDiscount = (id: string) => {
        setBannerMessage('')
        setBannerSettings((current) => ({
            ...current,
            selectedDiscountIds: toggleArrayValue(current.selectedDiscountIds, id),
        }))
    }

    const saveBannerSettings = async () => {
        try {
            setBannerSaving(true)
            setBannerMessage('')
            const res = await axios.put(`${API_BASE}/discounts/admin/banner`, bannerSettings, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setBannerSettings({
                    ...DEFAULT_PROMO_BANNER_SETTINGS,
                    ...res.data.data,
                })
                setBannerMessage('Promo banner saved.')
                fetchBannerSettings()
            }
        } catch (err: any) {
            setBannerMessage(err.response?.data?.error || 'Failed to save promo banner.')
        } finally {
            setBannerSaving(false)
        }
    }

    const formatAmount = (discount: DiscountCode) => {
        if (discount.type === 'free_shipping') {
            return 'Free shipping'
        }

        if (discount.type === 'buy_x_get_y') {
            const ruleConfig = parseRuleConfig(discount)
            if (!ruleConfig) return 'Buy/get promo'
            return `Buy ${ruleConfig.buyQuantity}, get ${ruleConfig.getQuantity} ${ruleConfig.getPercentOff === 100 ? 'free' : `${ruleConfig.getPercentOff}% off`}`
        }

        return discount.type === 'percentage'
            ? `${discount.amount}%`
            : `$${(discount.amount / 100).toFixed(2)}`
    }

    const formatScope = (discount: DiscountCode) => {
        if (discount.type !== 'buy_x_get_y') return ''
        const ruleConfig = parseRuleConfig(discount)
        if (!ruleConfig || ruleConfig.scope.type === 'all') return 'All products'
        if (ruleConfig.scope.type === 'categories') return `${ruleConfig.scope.categories.length} categories`
        return `${ruleConfig.scope.productIds.length} products`
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin" size={32} />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h2 className="text-2xl font-bold">Discount Codes</h2>
                    <p className="text-gray-400 text-sm">{discounts.length} codes total</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {BUY_GET_PRESETS.map((preset) => (
                        <button
                            key={preset.code}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className="flex items-center gap-2 border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm font-bold text-amber-200 hover:bg-amber-500/20"
                        >
                            <Gift size={16} />
                            {preset.label}
                        </button>
                    ))}
                    <button
                        onClick={() => setShowForm(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-white text-black font-bold hover:bg-gray-200"
                    >
                        <Plus size={18} />
                        Create Code
                    </button>
                </div>
            </div>

            {/* Promo Banner Settings */}
            <div className="rounded-lg border border-red-500/20 bg-zinc-900 p-5 shadow-[0_20px_80px_rgba(0,0,0,0.2)]">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div>
                        <div className="flex items-center gap-2">
                            <Megaphone size={20} className="text-red-300" />
                            <h3 className="text-xl font-bold">Promo Banner</h3>
                        </div>
                        <p className="mt-1 text-sm text-gray-400">
                            Shows selected active discount codes across the public storefront after the password gate.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => updateBannerField('enabled', !bannerSettings.enabled)}
                            className={`flex items-center gap-2 rounded px-4 py-2 text-sm font-bold ${
                                bannerSettings.enabled
                                    ? 'bg-green-500/15 text-green-300 ring-1 ring-green-500/30'
                                    : 'bg-zinc-800 text-gray-300 ring-1 ring-zinc-700'
                            }`}
                        >
                            {bannerSettings.enabled ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                            {bannerSettings.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                            type="button"
                            onClick={saveBannerSettings}
                            disabled={bannerSaving}
                            className="flex items-center gap-2 rounded bg-white px-4 py-2 text-sm font-bold text-black hover:bg-gray-200 disabled:opacity-60"
                        >
                            {bannerSaving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                            Save Banner
                        </button>
                    </div>
                </div>

                <div className="mt-5 grid gap-5 2xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.65fr)]">
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-sm text-gray-400">Headline</label>
                                <input
                                    type="text"
                                    value={bannerSettings.headline}
                                    maxLength={120}
                                    onChange={(event) => updateBannerField('headline', event.target.value)}
                                    className="w-full rounded border border-zinc-700 bg-zinc-800 px-3 py-2 text-white"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-sm text-gray-400">Footer Text (optional)</label>
                                <input
                                    type="text"
                                    value={bannerSettings.footerText}
                                    maxLength={180}
                                    placeholder="Must add at least 4 items to cart"
                                    onChange={(event) => updateBannerField('footerText', event.target.value)}
                                    className="w-full rounded border border-zinc-700 bg-zinc-800 px-3 py-2 text-white"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            {([
                                ['backgroundColor', 'Background'],
                                ['textColor', 'Text'],
                                ['accentColor', 'Accent'],
                            ] as const).map(([key, label]) => (
                                <label key={key} className="block text-sm text-gray-400">
                                    {label}
                                    <div className="mt-1 flex items-center gap-2 rounded border border-zinc-700 bg-zinc-800 px-2 py-2">
                                        <input
                                            type="color"
                                            value={bannerSettings[key]}
                                            onChange={(event) => updateBannerField(key, event.target.value)}
                                            className="h-8 w-10 cursor-pointer border-0 bg-transparent p-0"
                                        />
                                        <input
                                            type="text"
                                            value={bannerSettings[key]}
                                            onChange={(event) => updateBannerField(key, event.target.value)}
                                            className="min-w-0 flex-1 bg-transparent text-white outline-none"
                                        />
                                    </div>
                                </label>
                            ))}
                        </div>

                        <div>
                            <div className="mb-2 flex items-center justify-between gap-4">
                                <label className="block text-sm text-gray-400">Discount Codes To Show</label>
                                <span className="text-xs text-gray-500">
                                    {selectedBannerDiscounts.filter((discount) => discount.isCurrentlyValid).length} live selected
                                </span>
                            </div>
                            <div className="grid max-h-72 gap-2 overflow-y-auto rounded border border-zinc-800 bg-zinc-950 p-3 lg:grid-cols-2">
                                {bannerDiscounts.map((discount) => {
                                    const isSelected = bannerSettings.selectedDiscountIds.includes(discount.id)
                                    const canSelect = discount.isCurrentlyValid || isSelected
                                    return (
                                        <label
                                            key={discount.id}
                                            className={`flex items-start gap-3 rounded border px-3 py-3 text-sm ${
                                                discount.isCurrentlyValid
                                                    ? 'border-zinc-800 bg-zinc-900 text-gray-200'
                                                    : 'border-zinc-900 bg-zinc-950 text-gray-500'
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                disabled={!canSelect}
                                                onChange={() => toggleBannerDiscount(discount.id)}
                                                className="mt-1"
                                            />
                                            <span>
                                                <span className="block font-mono font-bold text-white">{discount.code}</span>
                                                <span className="block text-xs">{discount.label}</span>
                                                {!discount.isCurrentlyValid && (
                                                    <span className="mt-1 block text-xs text-red-300">Inactive, expired, maxed out, or invalid.</span>
                                                )}
                                            </span>
                                        </label>
                                    )
                                })}
                                {bannerDiscounts.length === 0 && (
                                    <p className="text-sm text-gray-500">No discount codes exist yet.</p>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="rounded border border-zinc-800 bg-black/40 p-4">
                        <p className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-gray-500">Preview</p>
                        {bannerSettings.enabled ? (
                            <div
                                className="rounded border border-white/10 px-4 py-4 text-center"
                                style={{
                                    backgroundColor: bannerSettings.backgroundColor,
                                    color: bannerSettings.textColor,
                                }}
                            >
                                <p
                                    className="text-[11px] font-black uppercase tracking-[0.22em]"
                                    style={{ color: bannerSettings.accentColor }}
                                >
                                    {bannerSettings.headline || DEFAULT_PROMO_BANNER_SETTINGS.headline}
                                </p>
                                <div className="mt-2 grid gap-1 text-sm">
                                    {selectedBannerDiscounts.filter((discount) => discount.isCurrentlyValid).map((discount) => (
                                        <div key={discount.id}>
                                            {discount.description}
                                            <span className="px-1 opacity-75">-</span>
                                            Use Code: <strong style={{ color: bannerSettings.accentColor }}>{discount.code}</strong>
                                        </div>
                                    ))}
                                    {selectedBannerDiscounts.filter((discount) => discount.isCurrentlyValid).length === 0 && (
                                        <p className="opacity-80">Select at least one active code to show the public banner.</p>
                                    )}
                                </div>
                                {bannerSettings.footerText && (
                                    <p className="mt-2 text-xs italic opacity-90">{bannerSettings.footerText}</p>
                                )}
                            </div>
                        ) : (
                            <div className="rounded border border-zinc-800 px-4 py-8 text-center text-sm text-gray-500">
                                Banner is disabled and hidden from customers.
                            </div>
                        )}
                        {bannerSettings.enabled && selectedBannerDiscounts.filter((discount) => discount.isCurrentlyValid).length === 0 && (
                            <p className="mt-3 text-xs text-amber-300">The public banner will stay hidden until at least one selected code is active and valid.</p>
                        )}
                        {bannerMessage && (
                            <p className={`mt-3 text-sm ${bannerMessage.includes('Failed') ? 'text-red-300' : 'text-green-300'}`}>
                                {bannerMessage}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {/* Create Form */}
            {showForm && (
                <motion.form
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    onSubmit={handleSubmit}
                    className="bg-zinc-900 border border-zinc-800 p-6 space-y-4"
                >
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h3 className="text-lg font-bold">New Discount Code</h3>
                            <p className="text-sm text-gray-400">Use presets or create a custom discount rule.</p>
                        </div>
                        <button type="button" onClick={() => { setShowForm(false); resetForm(); }} className="text-gray-400 hover:text-white">x</button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Code</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                                    placeholder="SAVE20"
                                    className="min-w-0 flex-1 bg-zinc-800 border border-zinc-700 px-3 py-2 rounded uppercase"
                                    required
                                />
                                <button type="button" onClick={generateCode} className="px-3 py-2 bg-zinc-800 border border-zinc-700 text-sm hover:bg-zinc-700">
                                    Generate
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Type</label>
                            <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
                                <button
                                    type="button"
                                    onClick={() => setType('percentage')}
                                    className={`flex items-center justify-center gap-2 py-2 border ${type === 'percentage' ? 'bg-white text-black border-white' : 'bg-zinc-800 border-zinc-700'}`}
                                >
                                    <Percent size={16} /> Percentage
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setType('fixed')}
                                    className={`flex items-center justify-center gap-2 py-2 border ${type === 'fixed' ? 'bg-white text-black border-white' : 'bg-zinc-800 border-zinc-700'}`}
                                >
                                    <DollarSign size={16} /> Fixed
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setType('free_shipping')}
                                    className={`flex items-center justify-center gap-2 py-2 border ${type === 'free_shipping' ? 'bg-white text-black border-white' : 'bg-zinc-800 border-zinc-700'}`}
                                >
                                    <Truck size={16} /> Shipping
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setType('buy_x_get_y')}
                                    className={`flex items-center justify-center gap-2 py-2 border ${type === 'buy_x_get_y' ? 'bg-white text-black border-white' : 'bg-zinc-800 border-zinc-700'}`}
                                >
                                    <Gift size={16} /> Buy/Get
                                </button>
                            </div>
                        </div>
                    </div>

                    {type === 'buy_x_get_y' ? (
                        <div className="space-y-4 rounded border border-amber-500/20 bg-amber-500/5 p-4">
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                                <div>
                                    <label className="block text-sm text-gray-400 mb-1">Buy Quantity</label>
                                    <input
                                        type="number"
                                        value={buyQuantity}
                                        onChange={(e) => setBuyQuantity(e.target.value)}
                                        min="1"
                                        className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm text-gray-400 mb-1">Get Quantity</label>
                                    <input
                                        type="number"
                                        value={getQuantity}
                                        onChange={(e) => setGetQuantity(e.target.value)}
                                        min="1"
                                        className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm text-gray-400 mb-1">Get Discount (%)</label>
                                    <input
                                        type="number"
                                        value={getPercentOff}
                                        onChange={(e) => setGetPercentOff(e.target.value)}
                                        min="1"
                                        max="100"
                                        className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm text-gray-400 mb-1">Min Eligible Items</label>
                                    <input
                                        type="number"
                                        value={minEligibleQuantity}
                                        onChange={(e) => setMinEligibleQuantity(e.target.value)}
                                        min="1"
                                        className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
                                <div>
                                    <label className="block text-sm text-gray-400 mb-1">Scope</label>
                                    <select
                                        value={scopeType}
                                        onChange={(event) => setScopeType(event.target.value as DiscountScopeType)}
                                        className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                                    >
                                        <option value="all">All products</option>
                                        <option value="categories">Selected categories</option>
                                        <option value="products">Selected products</option>
                                    </select>
                                </div>

                                {scopeType === 'categories' && (
                                    <div>
                                        <label className="block text-sm text-gray-400 mb-1">Eligible Categories</label>
                                        <div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto rounded border border-zinc-800 bg-zinc-950 p-3 md:grid-cols-2 xl:grid-cols-3">
                                            {categories.map((category) => (
                                                <label key={category} className="flex items-center gap-2 text-sm text-gray-300">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedCategories.includes(category)}
                                                        onChange={() => setSelectedCategories((current) => toggleArrayValue(current, category))}
                                                    />
                                                    {category}
                                                </label>
                                            ))}
                                            {categories.length === 0 && <p className="text-sm text-gray-500">No categories loaded.</p>}
                                        </div>
                                    </div>
                                )}

                                {scopeType === 'products' && (
                                    <div>
                                        <label className="block text-sm text-gray-400 mb-1">Eligible Products</label>
                                        <div className="max-h-56 space-y-2 overflow-y-auto rounded border border-zinc-800 bg-zinc-950 p-3">
                                            {products.map((product) => (
                                                <label key={product.id} className="flex items-start gap-2 text-sm text-gray-300">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedProductIds.includes(product.id)}
                                                        onChange={() => setSelectedProductIds((current) => toggleArrayValue(current, product.id))}
                                                        className="mt-1"
                                                    />
                                                    <span>
                                                        <span className="block text-white">{product.name}</span>
                                                        <span className="text-xs text-gray-500">{product.category}</span>
                                                    </span>
                                                </label>
                                            ))}
                                            {products.length === 0 && <p className="text-sm text-gray-500">No products loaded.</p>}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">
                                    {type === 'free_shipping' ? 'Benefit' : `Amount ${type === 'percentage' ? '(%)' : '($)'}`}
                                </label>
                                {type === 'free_shipping' ? (
                                    <div className="w-full rounded border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-gray-300">
                                        Waives the selected shipping rate at checkout.
                                    </div>
                                ) : (
                                    <input
                                        type="number"
                                        value={amount}
                                        onChange={(e) => setAmount(e.target.value)}
                                        placeholder={type === 'percentage' ? '20' : '10'}
                                        className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                                        min="1"
                                        max={type === 'percentage' ? 100 : undefined}
                                        required
                                    />
                                )}
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Min Order ($)</label>
                                <input
                                    type="number"
                                    value={minOrder}
                                    onChange={(e) => setMinOrder(e.target.value)}
                                    placeholder="0"
                                    className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                                />
                            </div>
                        </div>
                    )}

                    {type === 'buy_x_get_y' && (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Min Order ($)</label>
                                <input
                                    type="number"
                                    value={minOrder}
                                    onChange={(e) => setMinOrder(e.target.value)}
                                    placeholder="0"
                                    className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                                />
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Max Uses (optional)</label>
                            <input
                                type="number"
                                value={maxUses}
                                onChange={(e) => setMaxUses(e.target.value)}
                                placeholder="Unlimited"
                                className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Expires (optional)</label>
                            <input
                                type="date"
                                value={expiresAt}
                                onChange={(e) => setExpiresAt(e.target.value)}
                                className="w-full bg-zinc-800 border border-zinc-700 px-3 py-2 rounded"
                            />
                        </div>
                    </div>

                    <div className="flex gap-3 pt-2">
                        <button
                            type="submit"
                            disabled={saving}
                            className="px-6 py-2 bg-white text-black font-bold hover:bg-gray-200 flex items-center gap-2"
                        >
                            {saving && <Loader2 className="animate-spin" size={16} />}
                            Create Discount
                        </button>
                        <button
                            type="button"
                            onClick={() => { setShowForm(false); resetForm(); }}
                            className="px-6 py-2 border border-zinc-700 hover:border-white"
                        >
                            Cancel
                        </button>
                    </div>
                </motion.form>
            )}

            {/* Discounts List */}
            <div className="overflow-x-auto bg-zinc-900 border border-zinc-800">
                <table className="w-full min-w-[760px]">
                    <thead>
                        <tr className="border-b border-zinc-800 text-left text-sm text-gray-400">
                            <th className="p-4">Code</th>
                            <th className="p-4">Discount</th>
                            <th className="p-4">Min Order</th>
                            <th className="p-4">Uses</th>
                            <th className="p-4">Expires</th>
                            <th className="p-4">Status</th>
                            <th className="p-4">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {discounts.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="p-8 text-center text-gray-500">
                                    No discount codes yet. Create one above.
                                </td>
                            </tr>
                        ) : (
                            discounts.map((d) => (
                                <tr key={d.id} className="border-b border-zinc-800 hover:bg-zinc-800/50">
                                    <td className="p-4 font-mono font-bold">{d.code}</td>
                                    <td className="p-4">
                                        <div className="space-y-1">
                                            <span className={`inline-flex px-2 py-1 text-sm rounded ${
                                                d.type === 'percentage'
                                                    ? 'bg-purple-500/20 text-purple-400'
                                                    : d.type === 'fixed'
                                                        ? 'bg-green-500/20 text-green-400'
                                                        : d.type === 'buy_x_get_y'
                                                            ? 'bg-amber-500/20 text-amber-300'
                                                            : 'bg-sky-500/20 text-sky-300'
                                            }`}>
                                                {formatAmount(d)}
                                            </span>
                                            {formatScope(d) && <div className="text-xs text-gray-500">{formatScope(d)}</div>}
                                        </div>
                                    </td>
                                    <td className="p-4 text-gray-400">
                                        {d.min_order_amount > 0 ? `$${(d.min_order_amount / 100).toFixed(0)}` : '-'}
                                    </td>
                                    <td className="p-4 text-gray-400">
                                        {d.used_count}{d.max_uses ? ` / ${d.max_uses}` : ''}
                                    </td>
                                    <td className="p-4 text-gray-400">
                                        {d.expires_at ? new Date(d.expires_at).toLocaleDateString() : 'Never'}
                                    </td>
                                    <td className="p-4">
                                        <button onClick={() => toggleDiscount(d.id)} className="flex items-center gap-1">
                                            {d.active ? (
                                                <><ToggleRight className="text-green-400" size={20} /> <span className="text-green-400 text-sm">Active</span></>
                                            ) : (
                                                <><ToggleLeft className="text-gray-500" size={20} /> <span className="text-gray-500 text-sm">Inactive</span></>
                                            )}
                                        </button>
                                    </td>
                                    <td className="p-4">
                                        <button onClick={() => deleteDiscount(d.id)} className="text-red-400 hover:text-red-300">
                                            <Trash2 size={18} />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    )
}
