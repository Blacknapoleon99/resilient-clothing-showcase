import { motion } from 'framer-motion'
import { Home, ArrowLeft, Search } from 'lucide-react'

interface Props {
    onGoHome: () => void
    onGoBack: () => void
}

export default function NotFoundPage({ onGoHome, onGoBack }: Props) {
    return (
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-8">
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="text-center max-w-lg"
            >
                {/* Big 404 */}
                <motion.div
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.2, type: 'spring', stiffness: 100 }}
                    className="relative mb-8"
                >
                    <span className="text-[180px] font-black text-zinc-900 leading-none block">
                        404
                    </span>
                    <span className="absolute inset-0 text-[180px] font-black text-transparent leading-none block"
                        style={{
                            WebkitTextStroke: '2px #ef4444',
                        }}
                    >
                        404
                    </span>
                </motion.div>

                {/* Message */}
                <h1 className="text-3xl font-bold mb-4">Page Not Found</h1>
                <p className="text-gray-400 mb-8">
                    The page you're looking for doesn't exist or has been moved.
                    Let's get you back on track.
                </p>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <button
                        onClick={onGoHome}
                        className="flex items-center justify-center gap-2 px-8 py-4 bg-white text-black font-bold hover:bg-gray-200 transition-colors"
                    >
                        <Home size={18} />
                        Go Home
                    </button>
                    <button
                        onClick={onGoBack}
                        className="flex items-center justify-center gap-2 px-8 py-4 border border-zinc-700 text-white font-bold hover:bg-zinc-800 transition-colors"
                    >
                        <ArrowLeft size={18} />
                        Go Back
                    </button>
                </div>

                {/* Search suggestion */}
                <div className="mt-12 pt-8 border-t border-zinc-800">
                    <p className="text-sm text-gray-500 flex items-center justify-center gap-2">
                        <Search size={14} />
                        Try searching for what you need on our collection page
                    </p>
                </div>
            </motion.div>
        </div>
    )
}
