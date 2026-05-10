import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Image as ImageIcon, Video } from 'lucide-react'
import axios from 'axios'
import { API_BASE } from '../../config'

interface MediaSelectorProps {
  token?: string
  isOpen: boolean
  onClose: () => void
  onSelect: (media: any) => void
  type: 'image' | 'video' | 'all'
  title: string
  multiSelect?: boolean
}

const getDefaultFilter = (type: MediaSelectorProps['type']): 'all' | 'image' | 'video' => (
  type === 'all' ? 'all' : type
)

export default function MediaSelector({ token, isOpen, onClose, onSelect, type, title, multiSelect = false }: MediaSelectorProps) {
  const [media, setMedia] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'image' | 'video'>(getDefaultFilter(type))

  useEffect(() => {
    if (isOpen) {
      fetchMedia()
    }
  }, [isOpen, filter])

  useEffect(() => {
    if (!isOpen) return
    setFilter(getDefaultFilter(type))
  }, [isOpen, type])

  const fetchMedia = async () => {
    setLoading(true)
    try {
      const authToken = token || localStorage.getItem('auth_token')
      const url = filter === 'all' 
        ? `${API_BASE}/upload/media`
        : `${API_BASE}/upload/media?type=${filter}`
      const config: any = { withCredentials: true }
      if (authToken) {
        config.headers = { Authorization: `Bearer ${authToken}` }
      }

      const response = await axios.get(url, config)

      if (response.data.success) {
        setMedia(response.data.data)
      } else {
        setMedia([])
      }
    } catch (error) {
      console.error('Failed to fetch media:', error)
      setMedia([])
    } finally {
      setLoading(false)
    }
  }

  const handleSelect = (item: any) => {
    onSelect(item)
    if (!multiSelect) {
      onClose()
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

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
            className="fixed inset-0 z-50 flex items-center justify-center p-6"
            onClick={onClose}
          >
            <div
              className="bg-zinc-900 w-full max-w-5xl max-h-[80vh] overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">{title}</h2>
                  <p className="text-sm text-gray-400 mt-1">Select a file from your media library</p>
                </div>
                <button onClick={onClose} className="text-gray-400 hover:text-white">
                  <X size={24} />
                </button>
              </div>

              {/* Filter */}
              {type === 'all' && (
                <div className="p-4 border-b border-zinc-800 flex gap-2">
                  <button
                    onClick={() => setFilter('all')}
                    className={`px-4 py-2 text-sm transition-colors ${
                      filter === 'all' ? 'bg-white text-black' : 'bg-zinc-800 hover:bg-zinc-700'
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setFilter('image')}
                    className={`px-4 py-2 text-sm transition-colors ${
                      filter === 'image' ? 'bg-white text-black' : 'bg-zinc-800 hover:bg-zinc-700'
                    }`}
                  >
                    Images
                  </button>
                  <button
                    onClick={() => setFilter('video')}
                    className={`px-4 py-2 text-sm transition-colors ${
                      filter === 'video' ? 'bg-white text-black' : 'bg-zinc-800 hover:bg-zinc-700'
                    }`}
                  >
                    Videos
                  </button>
                </div>
              )}

              {/* Media Grid */}
              <div className="flex-1 overflow-y-auto p-6">
                {loading ? (
                  <div className="text-center py-12 text-gray-400">Loading media...</div>
                ) : media.length === 0 ? (
                  <div className="text-center py-12 text-gray-400">
                    No media files found. Upload some files first!
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {media.map((item) => (
                      <motion.div
                        key={item.id}
                        whileHover={{ scale: 1.05 }}
                        className="relative group bg-black border border-zinc-800 overflow-hidden cursor-pointer"
                        onClick={() => handleSelect(item)}
                      >
                        {/* Media Preview */}
                        <div className="aspect-square bg-black flex items-center justify-center overflow-hidden">
                          {item.type === 'image' ? (
                            <img 
                              src={item.url} 
                              alt={item.originalName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="relative w-full h-full">
                              <video 
                                src={item.url}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                                <Video size={48} className="text-white" />
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Info */}
                        <div className="p-2 space-y-1">
                          <p className="text-xs font-medium truncate" title={item.originalName}>
                            {item.originalName}
                          </p>
                          <div className="flex items-center justify-between text-xs text-gray-400">
                            <span>{item.type}</span>
                            <span>{formatFileSize(item.size)}</span>
                          </div>
                        </div>

                        {/* Hover Overlay */}
                        <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-colors flex items-center justify-center">
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="bg-white text-black px-4 py-2 font-bold">
                              SELECT
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-zinc-800 flex justify-between items-center">
                <p className="text-sm text-gray-400">
                  {media.length} file{media.length !== 1 ? 's' : ''} available
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={onClose}
                    className="px-6 py-2 border border-zinc-800 hover:bg-zinc-800 transition-colors"
                  >
                    {multiSelect ? 'Done' : 'Cancel'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
