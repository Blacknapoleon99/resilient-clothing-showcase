import { motion, AnimatePresence } from 'framer-motion'
import { X, Ruler } from 'lucide-react'

interface SizeGuideModalProps {
    isOpen: boolean
    onClose: () => void
    category?: 'tops' | 'bottoms' | 'outerwear'
}

export default function SizeGuideModal({ isOpen, onClose, category = 'tops' }: SizeGuideModalProps) {
    const topsSizes = [
        { size: 'XS', chest: '32-34"', length: '26"', shoulder: '16"' },
        { size: 'S', chest: '34-36"', length: '27"', shoulder: '17"' },
        { size: 'M', chest: '38-40"', length: '28"', shoulder: '18"' },
        { size: 'L', chest: '42-44"', length: '29"', shoulder: '19"' },
        { size: 'XL', chest: '46-48"', length: '30"', shoulder: '20"' },
        { size: 'XXL', chest: '50-52"', length: '31"', shoulder: '21"' },
    ]

    const bottomsSizes = [
        { size: '28', waist: '28"', inseam: '30"', hip: '36"' },
        { size: '30', waist: '30"', inseam: '30"', hip: '38"' },
        { size: '32', waist: '32"', inseam: '31"', hip: '40"' },
        { size: '34', waist: '34"', inseam: '31"', hip: '42"' },
        { size: '36', waist: '36"', inseam: '32"', hip: '44"' },
        { size: '38', waist: '38"', inseam: '32"', hip: '46"' },
    ]

    const sizes = category === 'bottoms' ? bottomsSizes : topsSizes
    const headers = category === 'bottoms'
        ? ['Size', 'Waist', 'Inseam', 'Hip']
        : ['Size', 'Chest', 'Length', 'Shoulder']

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/80 z-50"
                        onClick={onClose}
                    />
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4"
                        onClick={onClose}
                    >
                        <div
                            className="bg-zinc-900 text-white w-full max-w-lg p-6 relative"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <button
                                onClick={onClose}
                                className="absolute top-4 right-4 text-gray-400 hover:text-white"
                            >
                                <X size={20} />
                            </button>

                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-zinc-800 rounded-full flex items-center justify-center">
                                    <Ruler size={20} className="text-gray-400" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold">Size Guide</h3>
                                    <p className="text-gray-400 text-sm">All measurements in inches</p>
                                </div>
                            </div>

                            {/* Size Table */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-zinc-700">
                                            {headers.map((header) => (
                                                <th key={header} className="p-3 text-sm font-bold text-gray-300">
                                                    {header}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sizes.map((row, index) => (
                                            <tr key={index} className="border-b border-zinc-800 hover:bg-zinc-800/50">
                                                {Object.values(row).map((val, i) => (
                                                    <td key={i} className={`p-3 text-sm ${i === 0 ? 'font-bold text-white' : 'text-gray-400'}`}>
                                                        {val}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Measurement Tips */}
                            <div className="mt-6 p-4 bg-zinc-800 rounded">
                                <h4 className="font-bold text-sm mb-2">How to Measure</h4>
                                <ul className="text-sm text-gray-400 space-y-1">
                                    {category === 'bottoms' ? (
                                        <>
                                            <li>- <strong>Waist:</strong> Measure around natural waistline</li>
                                            <li>- <strong>Inseam:</strong> Measure from crotch to ankle</li>
                                            <li>- <strong>Hip:</strong> Measure around fullest part of hips</li>
                                        </>
                                    ) : (
                                        <>
                                            <li>- <strong>Chest:</strong> Measure under arms, around fullest part</li>
                                            <li>- <strong>Length:</strong> Measure from shoulder to hem</li>
                                            <li>- <strong>Shoulder:</strong> Measure from shoulder seam to seam</li>
                                        </>
                                    )}
                                </ul>
                            </div>

                            <p className="text-xs text-gray-500 mt-4 text-center">
                                When in doubt, size up. Our pieces are cut for a modern fit.
                            </p>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    )
}
