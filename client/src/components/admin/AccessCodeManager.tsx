import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../../config'
import { Key, Plus, Trash2, Users, Calendar, TrendingUp, Copy, Check } from 'lucide-react'

interface AccessCodeManagerProps {
    token: string
}

interface AccessCode {
    id: string
    code: string
    description: string | null
    grants_access_to: string
    valid_from: string | null
    valid_until: string | null
    max_uses: number | null
    current_uses: number
    active: boolean
    created_at: string
}

export default function AccessCodeManager({ token }: AccessCodeManagerProps) {
    const [codes, setCodes] = useState<AccessCode[]>([])
    const [loading, setLoading] = useState(true)
    const [showForm, setShowForm] = useState(false)
    const [copied, setCopied] = useState<string | null>(null)

    const [formData, setFormData] = useState({
        code: '',
        description: '',
        grantsAccessTo: 'early_access',
        maxUses: '',
        validUntil: ''
    })

    useEffect(() => {
        fetchCodes()
    }, [])

    const fetchCodes = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/access-codes/admin`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setCodes(res.data.data)
            }
        } catch (err) {
            console.error('Failed to fetch access codes:', err)
        } finally {
            setLoading(false)
        }
    }

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
            const payload: any = {
                code: formData.code,
                description: formData.description || null,
                grantsAccessTo: formData.grantsAccessTo,
            }

            if (formData.maxUses) payload.maxUses = parseInt(formData.maxUses)
            if (formData.validUntil) payload.validUntil = new Date(formData.validUntil).toISOString()

            await axios.post(`${API_BASE}/access-codes/admin`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            })

            await fetchCodes()
            setShowForm(false)
            setFormData({ code: '', description: '', grantsAccessTo: 'early_access', maxUses: '', validUntil: '' })
        } catch (err) {
            console.error('Failed to create code:', err)
            alert('Failed to create access code')
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this access code...')) return
        try {
            await axios.delete(`${API_BASE}/access-codes/admin/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            await fetchCodes()
        } catch (err) {
            console.error('Failed to delete code:', err)
        }
    }

    const copyCode = (code: string) => {
        navigator.clipboard.writeText(code)
        setCopied(code)
        setTimeout(() => setCopied(null), 2000)
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
            </div>
        )
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-8">
                <h2 className="text-4xl font-black">Access Codes</h2>
                <button
                    onClick={() => setShowForm(!showForm)}
                    className="flex items-center gap-2 bg-white text-black px-6 py-3 font-bold hover:bg-gray-200 transition-colors"
                >
                    <Plus size={20} /> New Code
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 mb-8">
                <div className="bg-zinc-900 border border-zinc-800 p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400">Total Codes</p>
                            <p className="text-3xl font-bold">{codes.length}</p>
                        </div>
                        <Key size={32} className="text-gray-600" />
                    </div>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400">Active Codes</p>
                            <p className="text-3xl font-bold">{codes.filter(c => c.active).length}</p>
                        </div>
                        <TrendingUp size={32} className="text-green-500" />
                    </div>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400">Total Uses</p>
                            <p className="text-3xl font-bold">{codes.reduce((sum, c) => sum + c.current_uses, 0)}</p>
                        </div>
                        <Users size={32} className="text-blue-500" />
                    </div>
                </div>
            </div>

            {/* Form */}
            {showForm && (
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-zinc-900 border border-zinc-800 p-6 mb-8"
                >
                    <h3 className="text-xl font-bold mb-4">Create New Access Code</h3>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Code *</label>
                                <input
                                    type="text"
                                    value={formData.code}
                                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                                    placeholder="e.g. EARLY_ACCESS_DEMO, EARLYACCESS"
                                    className="w-full bg-black border border-zinc-700 px-4 py-2 rounded"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Grants Access To</label>
                                <select
                                    value={formData.grantsAccessTo}
                                    onChange={(e) => setFormData({ ...formData, grantsAccessTo: e.target.value })}
                                    className="w-full bg-black border border-zinc-700 px-4 py-2 rounded"
                                >
                                    <option value="early_access">Early Access</option>
                                    <option value="exclusive_products">Exclusive Products</option>
                                    <option value="vip_pricing">VIP Pricing</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Description</label>
                            <textarea
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                placeholder="Describe what this code unlocks..."
                                className="w-full bg-black border border-zinc-700 px-4 py-2 rounded"
                                rows={2}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Max Uses (optional)</label>
                                <input
                                    type="number"
                                    value={formData.maxUses}
                                    onChange={(e) => setFormData({ ...formData, maxUses: e.target.value })}
                                    placeholder="Leave empty for unlimited"
                                    className="w-full bg-black border border-zinc-700 px-4 py-2 rounded"
                                    min="1"
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Expires On (optional)</label>
                                <input
                                    type="datetime-local"
                                    value={formData.validUntil}
                                    onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                                    className="w-full bg-black border border-zinc-700 px-4 py-2 rounded"
                                />
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="px-6 py-2 border border-zinc-700 hover:bg-zinc-800 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="flex-1 bg-white text-black px-6 py-2 font-bold hover:bg-gray-200 transition-colors"
                            >
                                Create Code
                            </button>
                        </div>
                    </form>
                </motion.div>
            )}

            {/* Codes Table */}
            {codes.length === 0 ? (
                <div className="text-center py-12 text-gray-400 bg-zinc-900 border border-zinc-800">
                    <Key size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No access codes yet. Create one to get started!</p>
                </div>
            ) : (
                <div className="bg-zinc-900 border border-zinc-800 overflow-hidden">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-zinc-800 text-left text-sm text-gray-400">
                                <th className="px-4 py-3">Code</th>
                                <th className="px-4 py-3">Description</th>
                                <th className="px-4 py-3">Type</th>
                                <th className="px-4 py-3">Uses</th>
                                <th className="px-4 py-3">Expires</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {codes.map((code) => (
                                <tr key={code.id} className="border-b border-zinc-800 hover:bg-zinc-800/50">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <code className="font-mono font-bold text-yellow-400">{code.code}</code>
                                            <button
                                                onClick={() => copyCode(code.code)}
                                                className="p-1 hover:bg-zinc-700 rounded"
                                            >
                                                {copied === code.code ? (
                                                    <Check size={14} className="text-green-400" />
                                                ) : (
                                                    <Copy size={14} className="text-gray-500" />
                                                )}
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-sm text-gray-400">{code.description || '-'}</td>
                                    <td className="px-4 py-3">
                                        <span className="text-xs bg-zinc-700 px-2 py-1 rounded">
                                            {code.grants_access_to.replace('_', ' ')}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="text-sm">
                                            {code.current_uses}
                                            {code.max_uses && ` / ${code.max_uses}`}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-sm text-gray-400">
                                        {code.valid_until ? (
                                            <div className="flex items-center gap-1">
                                                <Calendar size={12} />
                                                {new Date(code.valid_until).toLocaleDateString()}
                                            </div>
                                        ) : (
                                            'Never'
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`text-xs font-medium px-2 py-1 rounded ${code.active ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'
                                            }`}>
                                            {code.active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <button
                                            onClick={() => handleDelete(code.id)}
                                            className="p-1 hover:bg-zinc-700 rounded text-red-400"
                                        >
                                            <Trash2 size={16} />
                                        </button>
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
