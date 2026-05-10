import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X, Loader2 } from 'lucide-react'
import axios from 'axios'
import { API_BASE } from '../config'

interface Product {
    id: string
    name: string
    price: number
    frontImage?: string
    images?: string[]
}

interface SearchBarProps {
    onProductClick: (product: Product) => void
}

export default function SearchBar({ onProductClick }: SearchBarProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [query, setQuery] = useState('')
    const [results, setResults] = useState<Product[]>([])
    const [loading, setLoading] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout>>()

    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus()
        }
    }, [isOpen])

    useEffect(() => {
        // Debounced search
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current)
        }

        if (!query.trim()) {
            setResults([])
            return
        }

        setLoading(true)
        searchTimeoutRef.current = setTimeout(async () => {
            try {
                const response = await axios.get(`${API_BASE}/products`)
                if (response.data.success) {
                    const searchLower = query.toLowerCase()
                    const filtered = response.data.data.filter((p: Product) =>
                        p.name.toLowerCase().includes(searchLower)
                    ).slice(0, 6)
                    setResults(filtered)
                }
            } catch (err) {
                console.error('Search error:', err)
            } finally {
                setLoading(false)
            }
        }, 300)

        return () => {
            if (searchTimeoutRef.current) {
                clearTimeout(searchTimeoutRef.current)
            }
        }
    }, [query])

    const handleClose = () => {
        setIsOpen(false)
        setQuery('')
        setResults([])
    }

    const handleProductSelect = (product: Product) => {
        handleClose()
        onProductClick(product)
    }

    return (
        <>
            <button
                onClick={() => setIsOpen(true)}
                className="p-2 text-white hover:text-gray-300 transition-colors"
                aria-label="Search products"
            >
                <Search size={20} />
            </button>

            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* Backdrop */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/80 z-50"
                            onClick={handleClose}
                        />

                        {/* Search Modal */}
                        <motion.div
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            className="fixed top-0 left-0 right-0 z-50 p-4 md:p-8"
                            onClick={handleClose}
                        >
                            <div
                                className="max-w-2xl mx-auto"
                                onClick={(e) => e.stopPropagation()}
                            >
                                {/* Search Input */}
                                <div className="relative">
                                    <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        placeholder="Search products..."
                                        className="w-full bg-zinc-900 border border-zinc-700 rounded-lg pl-12 pr-12 py-4 text-white text-lg focus:outline-none focus:border-white placeholder-gray-500"
                                    />
                                    {loading ? (
                                        <Loader2 size={20} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 animate-spin" />
                                    ) : query && (
                                        <button
                                            onClick={() => setQuery('')}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                                        >
                                            <X size={20} />
                                        </button>
                                    )}
                                </div>

                                {/* Search Results */}
                                {results.length > 0 && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="mt-2 bg-zinc-900 border border-zinc-700 rounded-lg overflow-hidden"
                                    >
                                        {results.map((product, index) => (
                                            <button
                                                key={product.id}
                                                onClick={() => handleProductSelect(product)}
                                                className={`w-full flex items-center gap-4 p-4 hover:bg-zinc-800 transition-colors ${index > 0 ? 'border-t border-zinc-800' : ''
                                                    }`}
                                            >
                                                {/* Product Image */}
                                                <div className="w-12 h-12 bg-zinc-800 rounded overflow-hidden flex-shrink-0">
                                                    {product.frontImage || product.images?.[0] ? (
                                                        <img
                                                            src={product.frontImage || product.images?.[0]}
                                                            alt={product.name}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                                                            No Image
                                                        </div>
                                                    )}
                                                </div>
                                                {/* Product Info */}
                                                <div className="flex-1 text-left">
                                                    <p className="text-white font-medium">{product.name}</p>
                                                    <p className="text-gray-400 text-sm">${product.price}</p>
                                                </div>
                                            </button>
                                        ))}
                                    </motion.div>
                                )}

                                {/* No Results */}
                                {query && !loading && results.length === 0 && (
                                    <div className="mt-2 bg-zinc-900 border border-zinc-700 rounded-lg p-8 text-center">
                                        <p className="text-gray-400">No products found for "{query}"</p>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </>
    )
}
