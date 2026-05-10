import { useState, useEffect } from 'react'
import axios from 'axios'
import { API_BASE } from '../config'
import { Heart, Trash2, ShoppingBag, Loader2, ArrowLeft } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

interface WishlistItem {
    id: string
    productId: string
    name: string
    price: number
    image: string
    addedAt: string
}

interface Props {
    token: string | null
    onBack: () => void
    onAddToCart: (product: any) => void
    onViewProduct: (productId: string) => void
}

export default function WishlistPage({ token, onBack, onAddToCart, onViewProduct }: Props) {
    const [items, setItems] = useState<WishlistItem[]>([])
    const [loading, setLoading] = useState(true)
    const [removing, setRemoving] = useState<string | null>(null)

    useEffect(() => {
        if (token) {
            fetchWishlist()
        } else {
            setLoading(false)
        }
    }, [token])

    const fetchWishlist = async () => {
        try {
            const res = await axios.get(`${API_BASE}/wishlist`, {
                withCredentials: true,
            })
            if (res.data.success) {
                setItems(res.data.data)
            }
        } catch (err) {
            console.error('Failed to fetch wishlist:', err)
        } finally {
            setLoading(false)
        }
    }

    const removeFromWishlist = async (productId: string) => {
        setRemoving(productId)
        try {
            await axios.delete(`${API_BASE}/wishlist/${productId}`, {
                withCredentials: true,
            })
            setItems(items.filter(i => i.productId !== productId))
        } catch (err) {
            console.error('Failed to remove from wishlist:', err)
        } finally {
            setRemoving(null)
        }
    }

    const handleAddToCart = (item: WishlistItem) => {
        onAddToCart({
            id: item.productId,
            name: item.name,
            price: item.price,
            images: [item.image],
        })
    }

    if (!token) {
        return (
            <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-8">
                <Heart size={64} className="text-gray-600 mb-4" />
                <h1 className="text-2xl font-bold mb-2">Sign in to view your wishlist</h1>
                <p className="text-gray-400 mb-6">Save your favorite items and access them anytime</p>
                <button
                    onClick={onBack}
                    className="px-6 py-3 bg-white text-black font-bold hover:bg-gray-200"
                >
                    Go Back
                </button>
            </div>
        )
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-black text-white flex items-center justify-center">
                <Loader2 size={48} className="animate-spin text-gray-400" />
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-black text-white">
            {/* Header */}
            <div className="border-b border-zinc-800 px-6 py-4">
                <div className="max-w-7xl mx-auto flex items-center gap-4">
                    <button
                        onClick={onBack}
                        className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
                    >
                        <ArrowLeft size={24} />
                    </button>
                    <div className="flex items-center gap-3">
                        <Heart size={28} className="text-red-500" fill="currentColor" />
                        <h1 className="text-2xl font-bold">My Wishlist</h1>
                        <span className="bg-zinc-800 px-3 py-1 rounded-full text-sm">
                            {items.length} items
                        </span>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="max-w-7xl mx-auto p-6">
                {items.length === 0 ? (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-center py-20"
                    >
                        <Heart size={80} className="mx-auto text-gray-700 mb-4" />
                        <h2 className="text-xl font-bold mb-2">Your wishlist is empty</h2>
                        <p className="text-gray-400 mb-6">Browse our collection and save items you love</p>
                        <button
                            onClick={onBack}
                            className="px-8 py-3 bg-white text-black font-bold hover:bg-gray-200"
                        >
                            Start Shopping
                        </button>
                    </motion.div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        <AnimatePresence>
                            {items.map((item) => (
                                <motion.div
                                    key={item.id}
                                    layout
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    className="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden group"
                                >
                                    {/* Image */}
                                    <div
                                        className="aspect-square relative cursor-pointer overflow-hidden"
                                        onClick={() => onViewProduct(item.productId)}
                                    >
                                        <img
                                            src={item.image || '/placeholder.png'}
                                            alt={item.name}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                removeFromWishlist(item.productId)
                                            }}
                                            disabled={removing === item.productId}
                                            className="absolute top-3 right-3 p-2 bg-black/50 rounded-full hover:bg-red-500 transition-colors"
                                        >
                                            {removing === item.productId ? (
                                                <Loader2 size={18} className="animate-spin" />
                                            ) : (
                                                <Trash2 size={18} />
                                            )}
                                        </button>
                                    </div>

                                    {/* Info */}
                                    <div className="p-4">
                                        <h3
                                            className="font-bold text-lg mb-1 cursor-pointer hover:text-gray-300"
                                            onClick={() => onViewProduct(item.productId)}
                                        >
                                            {item.name}
                                        </h3>
                                        <p className="text-xl font-bold mb-4">${item.price.toFixed(2)}</p>

                                        <button
                                            onClick={() => handleAddToCart(item)}
                                            className="w-full bg-white text-black py-3 font-bold flex items-center justify-center gap-2 hover:bg-gray-200 transition-colors"
                                        >
                                            <ShoppingBag size={18} />
                                            Add to Cart
                                        </button>
                                    </div>
                                </motion.div>
                            ))}
                        </AnimatePresence>
                    </div>
                )}
            </div>
        </div>
    )
}
