import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Image as ImageIcon, Video, Trash2, Search, Filter } from 'lucide-react'
import axios from 'axios'
import { API_BASE } from '../../config'

interface MediaLibraryProps {
  token?: string
  onSelectMedia?: (media: any) => void
  selectionMode?: boolean
}

export default function MediaLibrary({ token, onSelectMedia, selectionMode = false }: MediaLibraryProps) {
  const [media, setMedia] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'image' | 'video'>('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetchMedia()
  }, [filter])

  const fetchMedia = async () => {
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
      }
    } catch (error) {
      console.error('Failed to fetch media:', error)
    } finally {
      setLoading(false)
    }
  }

  const deleteMedia = async (id: string) => {
    if (!confirm('Delete this media file...')) return

    try {
      const authToken = token || localStorage.getItem('auth_token')
      const config: any = { withCredentials: true }
      if (authToken) {
        config.headers = { Authorization: `Bearer ${authToken}` }
      }
      await axios.delete(`${API_BASE}/upload/media/${id}`, config)

      setMedia(media.filter(m => m.id !== id))
    } catch (error) {
      console.error('Failed to delete media:', error)
    }
  }

  const filteredMedia = media.filter(m =>
    m.originalName.toLowerCase().includes(search.toLowerCase())
  )

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Media Library</h2>
        <div className="flex items-center gap-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search files..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-4 py-2 bg-black border border-zinc-800 focus:outline-none focus:border-white transition-colors"
            />
          </div>

          {/* Filter */}
          <div className="flex items-center gap-2 bg-black border border-zinc-800 p-1">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-1 text-sm transition-colors ${filter === 'all' ? 'bg-white text-black' : 'text-gray-400 hover:text-white'
                }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('image')}
              className={`px-4 py-1 text-sm transition-colors ${filter === 'image' ? 'bg-white text-black' : 'text-gray-400 hover:text-white'
                }`}
            >
              Images
            </button>
            <button
              onClick={() => setFilter('video')}
              className={`px-4 py-1 text-sm transition-colors ${filter === 'video' ? 'bg-white text-black' : 'text-gray-400 hover:text-white'
                }`}
            >
              Videos
            </button>
          </div>
        </div>
      </div>

      {/* Media Grid */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading media...</div>
      ) : filteredMedia.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          No media files found. Upload some files to get started!
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredMedia.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`
                relative group bg-zinc-900 border border-zinc-800 overflow-hidden
                ${selectionMode ? 'cursor-pointer hover:border-white' : ''}
              `}
              onClick={() => selectionMode && onSelectMedia?.(item)}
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
              <div className="p-3 space-y-1">
                <p className="text-sm font-medium truncate" title={item.originalName}>
                  {item.originalName}
                </p>
                <div className="flex items-center justify-between text-xs text-gray-400">
                  <span>{item.type}</span>
                  <span>{formatFileSize(item.size)}</span>
                </div>
              </div>

              {/* Actions */}
              {!selectionMode && (
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteMedia(item.id)
                    }}
                    className="p-2 bg-red-500 hover:bg-red-600 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}

              {/* Selection Overlay */}
              {selectionMode && (
                <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-colors flex items-center justify-center">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="bg-white text-black px-4 py-2 font-bold">
                      SELECT
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
