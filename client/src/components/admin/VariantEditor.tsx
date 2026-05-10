import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../../config'
import { Plus, Trash2, Edit2, Save, X, Package } from 'lucide-react'
import MediaSelector from './MediaSelector'

interface Props {
    token: string
    productId: string
    productName: string
    onClose: () => void
}

interface Variant {
    id: string
    productId: string
    color: string
    colorCode?: string
    size: string
    sku?: string
    stockQuantity: number
    imageUrl?: string
}

interface PresetColor {
    name: string
    code: string
}

const PRESET_COLORS: PresetColor[] = [
    { name: 'Black', code: '#000000' },
    { name: 'White', code: '#FFFFFF' },
    { name: 'Red', code: '#FF0000' },
    { name: 'Blue', code: '#0000FF' },
    { name: 'Navy', code: '#000080' },
    { name: 'Green', code: '#008000' },
    { name: 'Yellow', code: '#FFFF00' },
    { name: 'Orange', code: '#FFA500' },
    { name: 'Purple', code: '#800080' },
    { name: 'Pink', code: '#FFC0CB' },
    { name: 'Gray', code: '#808080' },
    { name: 'Brown', code: '#8B4513' },
    { name: 'Beige', code: '#F5F5DC' },
    { name: 'Cream', code: '#FFFDD0' },
    // Half/Half combos
    { name: 'Black/White', code: '#000000/#FFFFFF' },
    { name: 'Black/Red', code: '#000000/#FF0000' },
    { name: 'Black/Yellow', code: '#000000/#FFFF00' },
    { name: 'Black/Blue', code: '#000000/#0000FF' },
    { name: 'White/Red', code: '#FFFFFF/#FF0000' },
    { name: 'White/Blue', code: '#FFFFFF/#0000FF' },
    { name: 'Red/White', code: '#FF0000/#FFFFFF' },
    { name: 'Navy/White', code: '#000080/#FFFFFF' },
    { name: 'Blue/Yellow', code: '#0000FF/#FFFF00' },
    { name: 'Red/Black', code: '#FF0000/#000000' },
]

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']

export default function VariantEditor({ token, productId, productName, onClose }: Props) {
    const [variants, setVariants] = useState<Variant[]>([])
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [showMediaSelector, setShowMediaSelector] = useState<string | null>(null) // variantId or 'new'

    // New variant form state
    const [showAddForm, setShowAddForm] = useState(false)
    const [newColor, setNewColor] = useState('')
    const [newSize, setNewSize] = useState('')
    const [newStock, setNewStock] = useState(0)
    const [newSku, setNewSku] = useState('')
    const [newImageUrl, setNewImageUrl] = useState('')

    // Edit state
    const [editingId, setEditingId] = useState<string | null>(null)
    const [editStock, setEditStock] = useState(0)
    const [editSku, setEditSku] = useState('')

    useEffect(() => {
        fetchVariants()
    }, [productId])

    const fetchVariants = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/products/${productId}/variants`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setVariants(res.data.data)
            }
        } catch (err) {
            console.error('Failed to fetch variants:', err)
        } finally {
            setLoading(false)
        }
    }

    const addVariant = async () => {
        if (!newColor || !newSize) return

        const selectedColor = PRESET_COLORS.find(c => c.name === newColor)

        try {
            setSaving(true)
            const res = await axios.post(`${API_BASE}/products/${productId}/variants`, {
                color: newColor,
                colorCode: selectedColor?.code,
                size: newSize,
                stockQuantity: newStock,
                sku: newSku || undefined,
                imageUrl: newImageUrl || undefined,
            }, {
                headers: { Authorization: `Bearer ${token}` }
            })

            if (res.data.success) {
                await fetchVariants()
                resetForm()
            }
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to create variant')
        } finally {
            setSaving(false)
        }
    }

    const updateVariantDetails = async (variantId: string, newQuantity: number, sku: string) => {
        try {
            await axios.put(`${API_BASE}/products/variants/${variantId}`, {
                stockQuantity: newQuantity,
                sku: sku.trim(),
            }, {
                headers: { Authorization: `Bearer ${token}` }
            })
            await fetchVariants()
            setEditingId(null)
            setEditSku('')
        } catch (err) {
            console.error('Failed to update variant:', err)
        }
    }

    const deleteVariant = async (variantId: string) => {
        if (!confirm('Delete this variant...')) return

        try {
            await axios.delete(`${API_BASE}/products/variants/${variantId}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            await fetchVariants()
        } catch (err) {
            console.error('Failed to delete variant:', err)
        }
    }

    const resetForm = () => {
        setShowAddForm(false)
        setNewColor('')
        setNewSize('')
        setNewStock(0)
        setNewSku('')
        setNewImageUrl('')
    }

    // Bulk add - add all sizes for a color
    const bulkAddColor = async (color: PresetColor, stockPerSize: number) => {
        try {
            setSaving(true)
            for (const size of SIZES) {
                // Check if variant already exists
                const exists = variants.find(v => v.color === color.name && v.size === size)
                if (!exists) {
                    await axios.post(`${API_BASE}/products/${productId}/variants`, {
                        color: color.name,
                        colorCode: color.code,
                        size: size,
                        stockQuantity: stockPerSize,
                    }, {
                        headers: { Authorization: `Bearer ${token}` }
                    })
                }
            }
            await fetchVariants()
        } catch (err) {
            console.error('Bulk add failed:', err)
        } finally {
            setSaving(false)
        }
    }

    const renderColorSwatch = (code: string, size = 'w-6 h-6') => {
        const isHalfHalf = code.includes('/')
        const [color1, color2] = isHalfHalf ? code.split('/') : [code, code]

        return (
            <div
                className={`${size} rounded-full border border-zinc-600`}
                style={isHalfHalf ? {
                    background: `linear-gradient(135deg, ${color1} 50%, ${color2} 50%)`
                } : {
                    backgroundColor: code
                }}
            />
        )
    }

    // Group variants by color
    const variantsByColor = variants.reduce((acc, v) => {
        if (!acc[v.color]) acc[v.color] = []
        acc[v.color].push(v)
        return acc
    }, {} as Record<string, Variant[]>)

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={onClose}
        >
            <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-zinc-900 rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-zinc-800">
                    <div>
                        <h2 className="text-2xl font-bold">Manage Variants</h2>
                        <p className="text-gray-400">{productName}</p>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-white">
                        <X size={24} />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto max-h-[calc(90vh-150px)]">
                    {loading ? (
                        <div className="text-center py-12">
                            <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto" />
                        </div>
                    ) : (
                        <>
                            {/* Quick Add Section */}
                            <div className="mb-8">
                                <h3 className="font-bold mb-4 flex items-center gap-2">
                                    <Package size={18} />
                                    Quick Add All Sizes for a Color
                                </h3>
                                <div className="flex flex-wrap gap-2">
                                    {PRESET_COLORS.slice(0, 14).map(color => (
                                        <button
                                            key={color.name}
                                            onClick={() => {
                                                const stock = prompt(`Stock quantity per size for ${color.name}:`, '10')
                                                if (stock) bulkAddColor(color, parseInt(stock) || 10)
                                            }}
                                            disabled={saving}
                                            className="flex items-center gap-2 px-3 py-2 bg-zinc-800 rounded hover:bg-zinc-700 disabled:opacity-50"
                                            title={`Add all sizes for ${color.name}`}
                                        >
                                            {renderColorSwatch(color.code)}
                                            <span className="text-sm">{color.name}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Variant List by Color */}
                            <div className="space-y-6">
                                {Object.entries(variantsByColor).map(([color, colorVariants]) => {
                                    const colorCode = colorVariants[0]?.colorCode || '#808080'
                                    return (
                                        <div key={color} className="bg-zinc-800 rounded-lg p-4">
                                            <div className="flex items-center gap-3 mb-4">
                                                {renderColorSwatch(colorCode, 'w-8 h-8')}
                                                <h4 className="font-bold text-lg">{color}</h4>
                                                <span className="text-gray-400 text-sm">
                                                    ({colorVariants.length} sizes)
                                                </span>
                                                {/* Color Image Preview/Button */}
                                                <div className="ml-auto flex items-center gap-2">
                                                    {colorVariants[0]?.imageUrl ? (
                                                        <img
                                                            src={colorVariants[0].imageUrl}
                                                            alt={`${color} variant`}
                                                            className="w-10 h-10 object-cover rounded border border-zinc-600"
                                                        />
                                                    ) : null}
                                                    <button
                                                        onClick={() => setShowMediaSelector(colorVariants[0]?.id || 'new')}
                                                        className="px-3 py-1 bg-zinc-700 rounded text-sm hover:bg-zinc-600 flex items-center gap-1"
                                                        title="Set image for this color"
                                                    >
                                                        Set Image
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-7 gap-2">
                                                {SIZES.map(size => {
                                                    const variant = colorVariants.find(v => v.size === size)
                                                    const isEditing = editingId === variant?.id

                                                    return (
                                                        <div
                                                            key={size}
                                                            className={`p-3 rounded text-center ${variant ? 'bg-zinc-700' : 'bg-zinc-900 opacity-40'
                                                                }`}
                                                        >
                                                            <div className="font-bold text-sm">{size}</div>
                                                            {variant && (
                                                                <>
                                                                    {isEditing ? (
                                                                        <div className="mt-1">
                                                                            <input
                                                                                type="number"
                                                                                value={editStock}
                                                                                onChange={e => setEditStock(parseInt(e.target.value) || 0)}
                                                                                className="w-full bg-zinc-800 border border-zinc-600 rounded px-2 py-1 text-center text-sm"
                                                                                min={0}
                                                                            />
                                                                            <input
                                                                                type="text"
                                                                                value={editSku}
                                                                                onChange={e => setEditSku(e.target.value)}
                                                                                className="mt-1 w-full bg-zinc-800 border border-zinc-600 rounded px-2 py-1 text-center text-[11px]"
                                                                                placeholder="SKU"
                                                                            />
                                                                            <div className="flex gap-1 mt-1">
                                                                                <button
                                                                                    onClick={() => updateVariantDetails(variant.id, editStock, editSku)}
                                                                                    className="flex-1 bg-green-600 rounded p-1 text-xs"
                                                                                >
                                                                                    <Save size={12} />
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => setEditingId(null)}
                                                                                    className="flex-1 bg-zinc-600 rounded p-1 text-xs"
                                                                                >
                                                                                    <X size={12} />
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <>
                                                                            <div className={`text-lg font-bold mt-1 ${variant.stockQuantity === 0 ? 'text-red-400' :
                                                                                variant.stockQuantity <= 5 ? 'text-orange-400' : 'text-green-400'
                                                                                }`}>
                                                                                {variant.stockQuantity}
                                                                            </div>
                                                                            <div
                                                                                className="mt-1 truncate text-[10px] uppercase tracking-[0.12em] text-zinc-400"
                                                                                title={variant.sku || 'No SKU set'}
                                                                            >
                                                                                {variant.sku || 'No SKU'}
                                                                            </div>
                                                                            <div className="flex gap-1 mt-2">
                                                                                <button
                                                                                    onClick={() => {
                                                                                        setEditingId(variant.id)
                                                                                        setEditStock(variant.stockQuantity)
                                                                                        setEditSku(variant.sku || '')
                                                                                    }}
                                                                                    className="flex-1 bg-zinc-600 rounded p-1 hover:bg-zinc-500"
                                                                                    title="Edit stock and SKU"
                                                                                >
                                                                                    <Edit2 size={12} className="mx-auto" />
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => deleteVariant(variant.id)}
                                                                                    className="flex-1 bg-red-900/50 rounded p-1 hover:bg-red-800"
                                                                                    title="Delete"
                                                                                >
                                                                                    <Trash2 size={12} className="mx-auto" />
                                                                                </button>
                                                                            </div>
                                                                        </>
                                                                    )}
                                                                </>
                                                            )}
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        </div>
                                    )
                                })}

                                {Object.keys(variantsByColor).length === 0 && (
                                    <div className="text-center py-12 text-gray-400">
                                        <Package size={48} className="mx-auto mb-4 opacity-50" />
                                        <p>No variants yet. Use Quick Add above to create variants.</p>
                                    </div>
                                )}
                            </div>

                            {/* Manual Add Form */}
                            <div className="mt-8 pt-6 border-t border-zinc-700">
                                {showAddForm ? (
                                    <div className="bg-zinc-800 rounded-lg p-4">
                                        <h4 className="font-bold mb-4">Add Single Variant</h4>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                            <div>
                                                <label className="block text-sm text-gray-400 mb-1">Color</label>
                                                <select
                                                    value={newColor}
                                                    onChange={e => setNewColor(e.target.value)}
                                                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-2"
                                                >
                                                    <option value="">Select color</option>
                                                    {PRESET_COLORS.map(c => (
                                                        <option key={c.name} value={c.name}>{c.name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm text-gray-400 mb-1">Size</label>
                                                <select
                                                    value={newSize}
                                                    onChange={e => setNewSize(e.target.value)}
                                                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-2"
                                                >
                                                    <option value="">Select size</option>
                                                    {SIZES.map(s => (
                                                        <option key={s} value={s}>{s}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm text-gray-400 mb-1">Stock</label>
                                                <input
                                                    type="number"
                                                    value={newStock}
                                                    onChange={e => setNewStock(parseInt(e.target.value) || 0)}
                                                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-2"
                                                    min={0}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm text-gray-400 mb-1">SKU (optional)</label>
                                                <input
                                                    type="text"
                                                    value={newSku}
                                                    onChange={e => setNewSku(e.target.value)}
                                                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-2"
                                                    placeholder="SKU-001"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex gap-2 mt-4">
                                            <button
                                                onClick={addVariant}
                                                disabled={!newColor || !newSize || saving}
                                                className="px-4 py-2 bg-white text-black font-bold rounded hover:bg-gray-200 disabled:opacity-50"
                                            >
                                                {saving ? 'Adding...' : 'Add Variant'}
                                            </button>
                                            <button
                                                onClick={resetForm}
                                                className="px-4 py-2 bg-zinc-700 rounded hover:bg-zinc-600"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <button
                                        onClick={() => setShowAddForm(true)}
                                        className="flex items-center gap-2 px-4 py-2 bg-zinc-800 rounded hover:bg-zinc-700"
                                    >
                                        <Plus size={18} />
                                        Add Single Variant
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </motion.div>

            {/* Media Selector */}
            {showMediaSelector && (
                <MediaSelector
                    token={token}
                    isOpen={true}
                    onClose={() => setShowMediaSelector(null)}
                    onSelect={async (media) => {
                        if (showMediaSelector === 'new') {
                            setNewImageUrl(media.url)
                        } else {
                            // Update existing variant with the image
                            try {
                                await axios.put(`${API_BASE}/products/variants/${showMediaSelector}`, {
                                    imageUrl: media.url
                                }, {
                                    headers: { Authorization: `Bearer ${token}` }
                                })
                                await fetchVariants()
                            } catch (err) {
                                console.error('Failed to update variant image:', err)
                            }
                        }
                        setShowMediaSelector(null)
                    }}
                    type="image"
                    title="Select Variant Image"
                />
            )}
        </motion.div>
    )
}
