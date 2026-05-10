import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import axios from 'axios'
import { API_BASE } from '../config'

interface CheckoutResultProps {
    type: 'success' | 'cancelled' | 'error'
    sessionId?: string
    onContinueShopping: () => void
    onClearCart?: () => void
}

interface OrderDetails {
    id: string
    orderNumber: string
    status: string
    totalAmount: number
    items: Array<{ name: string; price: number; quantity: number }>
    maskedEmail: string | null
    customerNote?: string | null
    shippingAddress?: {
        line1?: string | null
        line2?: string | null
        city?: string | null
        state?: string | null
        postal_code?: string | null
        country?: string | null
        name?: string | null
        phone?: string | null
    } | null
    createdAt: string
}

export default function CheckoutResult({ type, sessionId, onContinueShopping, onClearCart }: CheckoutResultProps) {
    const [orderDetails, setOrderDetails] = useState<OrderDetails | null>(null)
    const [loading, setLoading] = useState(type === 'success' && !!sessionId)

    useEffect(() => {
        if (type === 'success' && sessionId) {
            // Fetch order details
            axios.get(`${API_BASE}/checkout/order/${sessionId}`)
                .then(res => {
                    if (res.data.success) {
                        setOrderDetails(res.data.data)
                        onClearCart?.()
                    }
                })
                .catch(err => {
                    console.error('Failed to fetch order:', err)
                })
                .finally(() => {
                    setLoading(false)
                })
        }
    }, [sessionId, type, onClearCart])

    if (loading) {
        return (
            <div className="min-h-screen bg-black text-white flex items-center justify-center">
                <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                    className="w-12 h-12 border-4 border-white border-t-transparent rounded-full"
                />
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-lg w-full text-center"
            >
                {/* Logo at top */}
                <motion.img
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    src="/logo-text.png"
                    alt="RESILIENT"
                    className="h-12 mx-auto mb-8"
                />

                {type === 'success' && (
                    <>
                        {/* Success Icon */}
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', duration: 0.5 }}
                            className="w-24 h-24 mx-auto mb-6 rounded-full bg-green-500/20 flex items-center justify-center"
                        >
                            <svg className="w-12 h-12 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                        </motion.div>

                        <h1 className="text-4xl font-black mb-2">ORDER CONFIRMED!</h1>
                        <p className="text-gray-400 mb-6">
                            Thank you for your purchase!
                        </p>

                        {orderDetails && (
                            <div className="bg-zinc-900 rounded-lg p-6 mb-8 text-left">
                                {/* Order Number - Prominent display */}
                                <div className="text-center mb-6 pb-4 border-b border-zinc-800">
                                    <span className="text-gray-400 text-sm block mb-1">Order Number</span>
                                    <span className="text-2xl font-black tracking-wider text-white">
                                        {orderDetails.orderNumber}
                                    </span>
                                </div>

                                {/* Confirmation email notice */}
                                <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 mb-6">
                                    <p className="text-green-400 text-sm">
                                        Receipt email destination:<br />
                                        <span className="font-bold text-white">{orderDetails.maskedEmail || 'your email address'}</span>
                                        <br />
                                        <span className="text-xs text-green-300/80">Check inbox, spam, or promotions if it does not arrive shortly.</span>
                                    </p>
                                </div>

                                {/* Items */}
                                <div className="space-y-2 mb-4">
                                    {orderDetails.items.map((item, idx) => (
                                        <div key={idx} className="flex justify-between">
                                            <span>{item.name} x {item.quantity}</span>
                                            <span>${(item.price * item.quantity).toFixed(2)}</span>
                                        </div>
                                    ))}
                                </div>
                                <div className="border-t border-zinc-800 pt-4">
                                    <div className="flex justify-between text-xl font-bold">
                                        <span>Total</span>
                                        <span>${orderDetails.totalAmount.toFixed(2)}</span>
                                    </div>
                                </div>

                                {(orderDetails.shippingAddress || orderDetails.customerNote) && (
                                    <div className="mt-6 space-y-4 border-t border-zinc-800 pt-4">
                                        {orderDetails.shippingAddress && (
                                            <div>
                                                <div className="mb-2 text-sm font-bold text-gray-400">Shipping</div>
                                                <div className="space-y-1 text-sm text-gray-200">
                                                    {orderDetails.shippingAddress.name && <div>{orderDetails.shippingAddress.name}</div>}
                                                    {orderDetails.shippingAddress.line1 && <div>{orderDetails.shippingAddress.line1}</div>}
                                                    {orderDetails.shippingAddress.line2 && <div>{orderDetails.shippingAddress.line2}</div>}
                                                    {([orderDetails.shippingAddress.city, orderDetails.shippingAddress.state, orderDetails.shippingAddress.postal_code].filter(Boolean).join(', ')) && (
                                                        <div>{[orderDetails.shippingAddress.city, orderDetails.shippingAddress.state, orderDetails.shippingAddress.postal_code].filter(Boolean).join(', ')}</div>
                                                    )}
                                                    {orderDetails.shippingAddress.country && <div>{orderDetails.shippingAddress.country}</div>}
                                                    {orderDetails.shippingAddress.phone && <div className="text-gray-400">{orderDetails.shippingAddress.phone}</div>}
                                                </div>
                                            </div>
                                        )}

                                        {orderDetails.customerNote && (
                                            <div>
                                                <div className="mb-2 text-sm font-bold text-gray-400">Order Note</div>
                                                <div className="text-sm whitespace-pre-wrap text-gray-200">{orderDetails.customerNote}</div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}

                {type === 'cancelled' && (
                    <>
                        {/* Cancelled Icon */}
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', duration: 0.5 }}
                            className="w-24 h-24 mx-auto mb-6 rounded-full bg-yellow-500/20 flex items-center justify-center"
                        >
                            <svg className="w-12 h-12 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </motion.div>

                        <h1 className="text-4xl font-black mb-4">CHECKOUT CANCELLED</h1>
                        <p className="text-gray-400 mb-8">
                            Your order was not completed. Don't worry, your cart items are still saved.
                        </p>
                    </>
                )}

                {type === 'error' && (
                    <>
                        {/* Error Icon */}
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', duration: 0.5 }}
                            className="w-24 h-24 mx-auto mb-6 rounded-full bg-red-500/20 flex items-center justify-center"
                        >
                            <svg className="w-12 h-12 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </motion.div>

                        <h1 className="text-4xl font-black mb-4">PAYMENT FAILED</h1>
                        <p className="text-gray-400 mb-8">
                            Something went wrong with your payment. Please try again or use a different payment method.
                        </p>
                    </>
                )}

                <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={onContinueShopping}
                    className="w-full bg-white text-black py-4 font-bold hover:bg-gray-200 transition-colors"
                >
                    {type === 'success' ? 'CONTINUE SHOPPING' : 'BACK TO CART'}
                </motion.button>
            </motion.div>
        </div>
    )
}
