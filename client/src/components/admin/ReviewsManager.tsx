import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { Star, Check, X, Loader2 } from 'lucide-react'
import { API_BASE } from '../../config'

interface Review {
    id: string
    productId: string
    productName: string
    rating: number
    comment: string
    authorEmail: string
    authorName: string
    createdAt: string
}

interface Props {
    token: string
}

export default function ReviewsManager({ token }: Props) {
    const [reviews, setReviews] = useState<Review[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetchPendingReviews()
    }, [])

    const fetchPendingReviews = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/reviews/admin/pending`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.data.success) {
                setReviews(res.data.data)
            }
        } catch (err) {
            console.error('Failed to fetch pending reviews:', err)
        } finally {
            setLoading(false)
        }
    }

    const approveReview = async (id: string) => {
        try {
            await axios.put(`${API_BASE}/reviews/admin/${id}/approve`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            })
            setReviews(reviews.filter(r => r.id !== id))
        } catch (err) {
            alert('Failed to approve review')
        }
    }

    const deleteReview = async (id: string) => {
        if (!confirm('Delete this review...')) return
        try {
            await axios.delete(`${API_BASE}/reviews/admin/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            setReviews(reviews.filter(r => r.id !== id))
        } catch (err) {
            alert('Failed to delete review')
        }
    }

    const renderStars = (rating: number) => {
        return Array.from({ length: 5 }).map((_, i) => (
            <Star
                key={i}
                size={16}
                className={i < rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-600'}
            />
        ))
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
            <div>
                <h2 className="text-2xl font-bold">Pending Reviews</h2>
                <p className="text-gray-400 text-sm">{reviews.length} reviews awaiting approval</p>
            </div>

            {/* Reviews List */}
            {reviews.length === 0 ? (
                <div className="bg-zinc-900 border border-zinc-800 p-8 text-center text-gray-500">
                    <Star size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No pending reviews!</p>
                    <p className="text-sm">All reviews have been approved or there are no new submissions.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {reviews.map((review) => (
                        <motion.div
                            key={review.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-zinc-900 border border-zinc-800 p-6"
                        >
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    {/* Product & Rating */}
                                    <div className="flex items-center gap-4 mb-2">
                                        <span className="font-bold text-lg">{review.productName}</span>
                                        <div className="flex gap-0.5">{renderStars(review.rating)}</div>
                                    </div>

                                    {/* Comment */}
                                    <p className="text-gray-300 mb-4">
                                        {review.comment || <span className="text-gray-500 italic">No comment provided</span>}
                                    </p>

                                    {/* User Info */}
                                    <div className="text-sm text-gray-400 flex items-center gap-4">
                                        <span>By: <span className="text-white">{review.authorName || 'Anonymous'}</span></span>
                                        <span>({review.authorEmail})</span>
                                        <span>- {new Date(review.createdAt).toLocaleDateString()}</span>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex gap-2 ml-4">
                                    <button
                                        onClick={() => approveReview(review.id)}
                                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white font-bold hover:bg-green-500 transition-colors"
                                    >
                                        <Check size={18} />
                                        Approve
                                    </button>
                                    <button
                                        onClick={() => deleteReview(review.id)}
                                        className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white font-bold hover:bg-red-500 transition-colors"
                                    >
                                        <X size={18} />
                                        Delete
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    )
}
