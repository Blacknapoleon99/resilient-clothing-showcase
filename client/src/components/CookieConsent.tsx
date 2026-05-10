import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Cookie } from 'lucide-react'
import { COOKIE_CONSENT_KEY } from '../lib/http'

export default function CookieConsent() {
    const [showBanner, setShowBanner] = useState(false)

    useEffect(() => {
        // Check if user has already made a choice
        const consent = localStorage.getItem(COOKIE_CONSENT_KEY)
        if (!consent) {
            // Show banner after a short delay
            const timer = setTimeout(() => {
                setShowBanner(true)
            }, 1500)
            return () => clearTimeout(timer)
        }
    }, [])

    const handleAccept = () => {
        localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted')
        window.dispatchEvent(new Event('rslnt-cookie-consent-changed'))
        setShowBanner(false)
    }

    const handleDecline = () => {
        localStorage.setItem(COOKIE_CONSENT_KEY, 'declined')
        window.dispatchEvent(new Event('rslnt-cookie-consent-changed'))
        setShowBanner(false)
    }

    return (
        <AnimatePresence>
            {showBanner && (
                <motion.div
                    initial={{ y: 100, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 100, opacity: 0 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                    className="fixed bottom-0 left-0 right-0 z-50 p-4 md:p-6"
                >
                    <div className="max-w-4xl mx-auto bg-zinc-900 border border-zinc-800 rounded-lg p-4 md:p-6 shadow-2xl">
                        <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
                            <div className="flex items-start gap-3 flex-1">
                                <div className="hidden md:flex w-10 h-10 bg-zinc-800 rounded-full items-center justify-center flex-shrink-0">
                                    <Cookie size={20} className="text-gray-400" />
                                </div>
                                <div className="flex-1">
                                    <h3 className="font-bold text-white mb-1">We value your privacy</h3>
                                    <p className="text-sm text-gray-400">
                                        We use cookies to enhance your browsing experience, serve personalized content, and analyze our traffic.
                                        By clicking "Accept", you consent to our use of cookies.{' '}
                                        <a
                                            href="/privacy"
                                            className="text-white underline hover:text-gray-300"
                                        >
                                            Learn more
                                        </a>
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3 w-full md:w-auto">
                                <button
                                    onClick={handleDecline}
                                    className="flex-1 md:flex-none px-4 py-2 text-sm font-medium text-gray-400 hover:text-white border border-zinc-700 rounded hover:border-zinc-500 transition-colors"
                                >
                                    Decline
                                </button>
                                <button
                                    onClick={handleAccept}
                                    className="flex-1 md:flex-none px-6 py-2 text-sm font-bold bg-white text-black rounded hover:bg-gray-200 transition-colors"
                                >
                                    Accept
                                </button>
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    )
}
