import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import axios from 'axios'
import { API_BASE } from '../config'
import { Star, Send } from 'lucide-react'

interface Review {
    id: string
    rating: number
    comment: string
    authorName: string
    createdAt: string
    verifiedPurchase?: boolean
}

interface ReviewEligibility {
    canReview: boolean
    reason?: string
}

interface Props {
    productId: string
    token: string | null
    user: any
}

export default function ProductReviews({ productId, token, user }: Props) {
    const [reviews, setReviews] = useState<Review[]>([])
    const [averageRating, setAverageRating] = useState<string | null>(null)
    const [totalReviews, setTotalReviews] = useState(0)
    const [loading, setLoading] = useState(true)
    const [eligibility, setEligibility] = useState<ReviewEligibility | null>(null)
    const [eligibilityLoading, setEligibilityLoading] = useState(false)

    // Form state
    const [showForm, setShowForm] = useState(false)
    const [rating, setRating] = useState(5)
    const [comment, setComment] = useState('')
    const [submitting, setSubmitting] = useState(false)

    useEffect(() => {
        fetchReviews()
    }, [productId])

    useEffect(() => {
        if (!token || !user) {
            setEligibility(null)
            setShowForm(false)
            return
        }

        void fetchEligibility()
    }, [productId, token, user])

    const fetchReviews = async () => {
        try {
            setLoading(true)
            const res = await axios.get(`${API_BASE}/reviews/${productId}`)
            if (res.data.success) {
                setReviews(res.data.data.reviews)
                setAverageRating(res.data.data.averageRating)
                setTotalReviews(res.data.data.totalReviews)
            }
        } catch (err) {
            console.error('Failed to fetch reviews:', err)
        } finally {
            setLoading(false)
        }
    }

    const fetchEligibility = async () => {
        try {
            setEligibilityLoading(true)
            const res = await axios.get(`${API_BASE}/reviews/${productId}/eligibility`, {
                withCredentials: true,
            })
            if (res.data.success) {
                setEligibility(res.data.data)
            }
        } catch (err: any) {
            setEligibility({
                canReview: false,
                reason: err.response?.data?.error || 'Only verified purchasers can review this product.'
            })
        } finally {
            setEligibilityLoading(false)
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!token || !eligibility?.canReview) return

        try {
            setSubmitting(true)
            const res = await axios.post(`${API_BASE}/reviews/${productId}`, {
                rating,
                comment
            }, {
                withCredentials: true,
            })
            if (res.data.success) {
                setShowForm(false)
                setComment('')
                setRating(5)
                alert(res.data.message)
            }
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to submit review')
        } finally {
            setSubmitting(false)
        }
    }

    const renderStars = (count: number, interactive = false, size = 16) => {
        return (
            <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                    <button
                        key={star}
                        type="button"
                        onClick={() => interactive && setRating(star)}
                        className={`${interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default'} transition-transform`}
                        disabled={!interactive}
                    >
                        <Star
                            size={size}
                            className={star <= count ? 'fill-yellow-400 text-yellow-400' : 'text-zinc-600'}
                        />
                    </button>
                ))}
            </div>
        )
    }

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        })
    }

    return (
        <div className="mt-16 border-t border-zinc-800 pt-12">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h3 className="text-2xl font-bold">Customer Reviews</h3>
                    {averageRating && (
                        <div className="flex items-center gap-2 mt-2">
                            {renderStars(Math.round(parseFloat(averageRating)))}
                            <span className="text-lg font-bold">{averageRating}</span>
                            <span className="text-gray-400">({totalReviews} reviews)</span>
                        </div>
                    )}
                    <p className="text-sm text-gray-500 mt-2">Reviews are limited to verified purchasers and still require approval before they appear.</p>
                </div>
                {user && eligibility?.canReview && !showForm && (
                    <button
                        onClick={() => setShowForm(true)}
                        className="px-6 py-2 bg-white text-black font-bold hover:bg-gray-200 transition-colors"
                    >
                        Write a Review
                    </button>
                )}
            </div>

            {/* Review Form */}
            {showForm && (
                <motion.form
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    onSubmit={handleSubmit}
                    className="bg-zinc-900 border border-zinc-800 p-6 mb-8"
                >
                    <h4 className="font-bold mb-4">Write Your Review</h4>

                    <div className="mb-4">
                        <label className="block text-sm text-gray-400 mb-2">Rating</label>
                        {renderStars(rating, true, 24)}
                    </div>

                    <div className="mb-4">
                        <label className="block text-sm text-gray-400 mb-2">Your Review (optional)</label>
                        <textarea
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            rows={4}
                            maxLength={1000}
                            className="w-full bg-zinc-800 border border-zinc-700 rounded px-4 py-2 resize-none"
                            placeholder="Share your thoughts about this product..."
                        />
                        <div className="mt-2 text-xs text-gray-500 text-right">{comment.length}/1000</div>
                    </div>

                    <div className="flex gap-3">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-6 py-2 bg-white text-black font-bold hover:bg-gray-200 transition-colors flex items-center gap-2"
                        >
                            <Send size={16} />
                            {submitting ? 'Submitting...' : 'Submit Review'}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="px-6 py-2 border border-zinc-700 hover:border-white transition-colors"
                        >
                            Cancel
                        </button>
                    </div>
                </motion.form>
            )}

            {/* Reviews List */}
            {loading ? (
                <div className="flex justify-center py-8">
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
            ) : reviews.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                    <p>No reviews yet. Be the first to review this product!</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {reviews.map((review) => (
                        <motion.div
                            key={review.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="border-b border-zinc-800 pb-6"
                        >
                            <div className="flex items-center gap-3 mb-2">
                                {renderStars(review.rating)}
                                <span className="font-medium">{review.authorName}</span>
                                {review.verifiedPurchase && (
                                    <span className="text-[10px] uppercase tracking-[0.2em] text-green-400 border border-green-400/40 px-2 py-1 rounded-full">
                                        Verified Purchase
                                    </span>
                                )}
                                <span className="text-sm text-gray-500">{formatDate(review.createdAt)}</span>
                            </div>
                            {review.comment && (
                                <p className="text-gray-300">{review.comment}</p>
                            )}
                        </motion.div>
                    ))}
                </div>
            )}

            {!user && (
                <p className="text-center text-gray-500 mt-6">
                    Log in and complete a purchase to write a review.
                </p>
            )}

            {user && !eligibilityLoading && eligibility && !eligibility.canReview && (
                <p className="text-center text-gray-500 mt-6">
                    {eligibility.reason || 'Only verified purchasers can review this product.'}
                </p>
            )}
        </div>
    )
}
