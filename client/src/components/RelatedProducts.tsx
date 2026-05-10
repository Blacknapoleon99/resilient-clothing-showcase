import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../config'
import { formatUsd } from '../utils/price'

interface Product {
    id: string
    name: string
    price: number
    images: string[]
    frontImage?: string
    category: string
}

interface Props {
    currentProductId: string
    category: string
    onProductClick: (product: Product) => void
}

export default function RelatedProducts({ currentProductId, category, onProductClick }: Props) {
    const [products, setProducts] = useState<Product[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetchRelated()
    }, [currentProductId, category])

    const fetchRelated = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/products?category=${category}`)
            if (res.data.success) {
                // Filter out current product and limit to 4
                const related = res.data.data
                    .filter((p: Product) => p.id !== currentProductId)
                    .slice(0, 4)
                setProducts(related)
            }
        } catch (err) {
            console.error('Failed to fetch related products:', err)
        } finally {
            setLoading(false)
        }
    }

    if (loading || products.length === 0) return null

    return (
        <section className="mt-20 border-t border-zinc-200 pt-10">
            <div className="mb-8 flex items-end justify-between gap-6">
                <div>
                    <p className="text-xs font-bold uppercase tracking-[0.24em] text-zinc-500">More In Rotation</p>
                    <h3 className="mt-2 text-2xl font-black tracking-tight text-black">Related Products</h3>
                </div>
                <p className="hidden max-w-md text-sm leading-6 text-zinc-500 md:block">
                    More pieces from the same category, using the same product-page layout and live catalog pricing.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {products.map((product, idx) => (
                    <motion.div
                        key={product.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        onClick={() => onProductClick(product)}
                        className="group cursor-pointer border border-zinc-200 bg-white p-3 transition-colors hover:border-black"
                    >
                        <div className="aspect-[4/5] overflow-hidden border border-zinc-200 bg-[linear-gradient(180deg,#f7f7f7_0%,#ececec_100%)]">
                            <img
                                src={product.frontImage || product.images[0]}
                                alt={product.name}
                                className="h-full w-full object-contain p-6 transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                        </div>
                        <div className="mt-3 space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500">{product.category}</p>
                            <h4 className="text-sm font-bold text-black transition-colors group-hover:text-zinc-700">{product.name}</h4>
                            <p className="text-sm font-medium text-zinc-600">{formatUsd(product.price)}</p>
                        </div>
                    </motion.div>
                ))}
            </div>
        </section>
    )
}
