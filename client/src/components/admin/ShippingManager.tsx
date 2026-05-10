import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../../config'
import { Truck, Plus, Edit2, Trash2, Save, X, Globe, DollarSign } from 'lucide-react'

interface ShippingRate {
    id: string
    regionName: string
    displayName: string
    priceCents: number
    minDays: number | null
    maxDays: number | null
    countryCodes: string
    active: boolean
    sortOrder: number
}

export default function ShippingManager({ token }: { token: string }) {
    const [rates, setRates] = useState<ShippingRate[]>([])
    const [loading, setLoading] = useState(true)
    const [editing, setEditing] = useState<ShippingRate | null>(null)
    const [showForm, setShowForm] = useState(false)
    const [saving, setSaving] = useState(false)

    const [form, setForm] = useState({
        regionName: '',
        displayName: '',
        priceCents: 0,
        minDays: 5,
        maxDays: 7,
        countryCodes: '',
        sortOrder: 0,
    })

    useEffect(() => {
        fetchRates()
    }, [])

    const fetchRates = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/shipping/rates/admin`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setRates(res.data.data)
            }
        } catch (err) {
            console.error('Failed to fetch shipping rates:', err)
        } finally {
            setLoading(false)
        }
    }

    const resetForm = () => {
        setForm({
            regionName: '',
            displayName: '',
            priceCents: 0,
            minDays: 5,
            maxDays: 7,
            countryCodes: '',
            sortOrder: rates.length,
        })
        setEditing(null)
    }

    const startEdit = (rate: ShippingRate) => {
        setEditing(rate)
        setForm({
            regionName: rate.regionName,
            displayName: rate.displayName,
            priceCents: rate.priceCents,
            minDays: rate.minDays || 5,
            maxDays: rate.maxDays || 7,
            countryCodes: rate.countryCodes,
            sortOrder: rate.sortOrder,
        })
        setShowForm(true)
    }

    const handleSave = async () => {
        try {
            setSaving(true)
            if (editing) {
                await axios.put(`${API_BASE}/shipping/rates/${editing.id}`, form, {
                    headers: { Authorization: `Bearer ${token}` }
                })
            } else {
                await axios.post(`${API_BASE}/shipping/rates`, form, {
                    headers: { Authorization: `Bearer ${token}` }
                })
            }
            await fetchRates()
            setShowForm(false)
            resetForm()
        } catch (err) {
            console.error('Failed to save rate:', err)
            alert('Failed to save shipping rate')
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this shipping rate...')) return
        try {
            await axios.delete(`${API_BASE}/shipping/rates/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            await fetchRates()
        } catch (err) {
            console.error('Failed to delete rate:', err)
        }
    }

    const toggleActive = async (rate: ShippingRate) => {
        try {
            await axios.put(`${API_BASE}/shipping/rates/${rate.id}`, {
                active: !rate.active
            }, {
                headers: { Authorization: `Bearer ${token}` }
            })
            await fetchRates()
        } catch (err) {
            console.error('Failed to toggle rate:', err)
        }
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-8">
                <h2 className="text-4xl font-black">Shipping Rates</h2>
                <button
                    onClick={() => { resetForm(); setShowForm(true) }}
                    className="flex items-center gap-2 bg-white text-black px-6 py-3 font-bold hover:bg-gray-200 transition-colors"
                >
                    <Plus size={20} /> Add Rate
                </button>
            </div>

            {/* Form */}
            {showForm && (
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-zinc-900 border border-zinc-800 p-6 mb-8"
                >
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-bold">{editing ? 'Edit Rate' : 'New Shipping Rate'}</h3>
                        <button onClick={() => { setShowForm(false); resetForm() }} className="text-gray-400 hover:text-white">
                            <X size={20} />
                        </button>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-6">
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Region Name</label>
                            <input
                                type="text"
                                value={form.regionName}
                                onChange={(e) => setForm({ ...form, regionName: e.target.value })}
                                className="w-full bg-black border border-zinc-700 px-4 py-2 rounded"
                                placeholder="USA, Canada, Europe, etc."
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Display Name</label>
                            <input
                                type="text"
                                value={form.displayName}
                                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                                className="w-full bg-black border border-zinc-700 px-4 py-2 rounded"
                                placeholder="Standard Shipping (5-7 days)"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Price (cents)</label>
                            <div className="relative">
                                <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                                <input
                                    type="number"
                                    value={form.priceCents}
                                    onChange={(e) => setForm({ ...form, priceCents: parseInt(e.target.value) || 0 })}
                                    className="w-full bg-black border border-zinc-700 pl-10 pr-4 py-2 rounded"
                                    placeholder="599 = $5.99"
                                />
                            </div>
                            <p className="text-xs text-gray-500 mt-1">${(form.priceCents / 100).toFixed(2)}</p>
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Country Codes</label>
                            <div className="relative">
                                <Globe size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                                <input
                                    type="text"
                                    value={form.countryCodes}
                                    onChange={(e) => setForm({ ...form, countryCodes: e.target.value })}
                                    className="w-full bg-black border border-zinc-700 pl-10 pr-4 py-2 rounded"
                                    placeholder="US, CA or * for all"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Min Days</label>
                            <input
                                type="number"
                                value={form.minDays}
                                onChange={(e) => setForm({ ...form, minDays: parseInt(e.target.value) || 0 })}
                                className="w-full bg-black border border-zinc-700 px-4 py-2 rounded"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Max Days</label>
                            <input
                                type="number"
                                value={form.maxDays}
                                onChange={(e) => setForm({ ...form, maxDays: parseInt(e.target.value) || 0 })}
                                className="w-full bg-black border border-zinc-700 px-4 py-2 rounded"
                            />
                        </div>
                    </div>

                    <button
                        onClick={handleSave}
                        disabled={saving || !form.regionName || !form.displayName || !form.countryCodes}
                        className="flex items-center gap-2 bg-white text-black px-6 py-3 font-bold hover:bg-gray-200 disabled:opacity-50"
                    >
                        <Save size={18} /> {saving ? 'Saving...' : 'Save Rate'}
                    </button>
                </motion.div>
            )}

            {/* Rates Table */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
            ) : rates.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                    <Truck size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No shipping rates configured</p>
                </div>
            ) : (
                <div className="bg-zinc-900 border border-zinc-800 overflow-hidden">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-zinc-800 text-left text-sm text-gray-400">
                                <th className="px-4 py-3">Region</th>
                                <th className="px-4 py-3">Display Name</th>
                                <th className="px-4 py-3">Price</th>
                                <th className="px-4 py-3">Delivery</th>
                                <th className="px-4 py-3">Countries</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rates.map(rate => (
                                <tr key={rate.id} className="border-b border-zinc-800 hover:bg-zinc-800/50">
                                    <td className="px-4 py-3 font-medium">{rate.regionName}</td>
                                    <td className="px-4 py-3">{rate.displayName}</td>
                                    <td className="px-4 py-3 font-bold">${(rate.priceCents / 100).toFixed(2)}</td>
                                    <td className="px-4 py-3 text-gray-400">
                                        {rate.minDays && rate.maxDays ? `${rate.minDays}-${rate.maxDays} days` : '-'}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="text-xs bg-zinc-700 px-2 py-1 rounded">
                                            {rate.countryCodes === '*' ? 'All Countries' : rate.countryCodes}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <button
                                            onClick={() => toggleActive(rate)}
                                            className={`text-xs font-medium px-2 py-1 rounded ${rate.active
                                                    ? 'bg-green-500/10 text-green-400'
                                                    : 'bg-red-500/10 text-red-400'
                                                }`}
                                        >
                                            {rate.active ? 'Active' : 'Inactive'}
                                        </button>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <button onClick={() => startEdit(rate)} className="p-1 hover:bg-zinc-700 rounded">
                                                <Edit2 size={16} />
                                            </button>
                                            <button onClick={() => handleDelete(rate.id)} className="p-1 hover:bg-zinc-700 rounded text-red-400">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}
