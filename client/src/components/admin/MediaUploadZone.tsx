import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, X, Image as ImageIcon, Video, Loader, CheckCircle, AlertCircle } from 'lucide-react'
import axios from 'axios'
import { API_BASE } from '../../config'

interface MediaUploadZoneProps {
  token?: string
  type: 'image' | 'video'
  onUploadSuccess: (media: any) => void
  maxSizeMB?: number
  maxFiles?: number // Only for images
}

interface UploadingFile {
  id: string
  file: File
  preview: string
  progress: number
  status: 'pending' | 'uploading' | 'success' | 'error'
  error?: string
}

export default function MediaUploadZone({
  token,
  type,
  onUploadSuccess,
  maxSizeMB = 50,
  maxFiles = 25
}: MediaUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([])
  const [error, setError] = useState('')

  const acceptedTypes = type === 'image'
    ? 'image/jpeg,image/jpg,image/png,image/webp,image/avif,image/gif'
    : 'video/mp4,video/webm,video/quicktime'

  const isUploading = uploadingFiles.some(f => f.status === 'uploading' || f.status === 'pending')

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    const files = Array.from(e.dataTransfer.files)
    handleFiles(files)
  }, [])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files) {
      handleFiles(Array.from(files))
    }
    // Reset input so same files can be selected again
    e.target.value = ''
  }

  const handleFiles = async (files: File[]) => {
    setError('')

    // For video, only allow 1 file
    if (type === 'video' && files.length > 1) {
      setError('Please upload one video at a time')
      return
    }

    // For images, limit to maxFiles
    if (type === 'image' && files.length > maxFiles) {
      setError(`Maximum ${maxFiles} images at a time`)
      return
    }

    const validTypes = acceptedTypes.split(',')
    const maxSize = maxSizeMB * 1024 * 1024

    // Validate and create upload entries
    const newFiles: UploadingFile[] = []

    for (const file of files) {
      if (!validTypes.includes(file.type)) {
        setError(`Invalid file type: ${file.name}`)
        continue
      }
      if (file.size > maxSize) {
        setError(`File too large: ${file.name} (max ${maxSizeMB}MB)`)
        continue
      }

      // Create preview
      const preview = URL.createObjectURL(file)

      newFiles.push({
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        file,
        preview,
        progress: 0,
        status: 'pending'
      })
    }

    if (newFiles.length === 0) return

    setUploadingFiles(prev => [...prev, ...newFiles])

    // Upload files sequentially
    for (const uf of newFiles) {
      await uploadFile(uf)
    }
  }

  const uploadFile = async (uf: UploadingFile) => {
    setUploadingFiles(prev => prev.map(f =>
      f.id === uf.id ? { ...f, status: 'uploading' } : f
    ))

    try {
      const formData = new FormData()
      formData.append('file', uf.file)

      const authToken = token || localStorage.getItem('auth_token')
      const endpoint = type === 'image' ? '/upload/image' : '/upload/video'
      const requestConfig: any = {
        withCredentials: true,
        onUploadProgress: (progressEvent: any) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1))
          setUploadingFiles(prev => prev.map(f =>
            f.id === uf.id ? { ...f, progress: percentCompleted } : f
          ))
        },
      }
      if (authToken) {
        requestConfig.headers = { Authorization: `Bearer ${authToken}` }
      }

      const response = await axios.post(`${API_BASE}${endpoint}`, formData, requestConfig)

      setUploadingFiles(prev => prev.map(f =>
        f.id === uf.id ? { ...f, status: 'success', progress: 100 } : f
      ))

      onUploadSuccess(response.data.data)

      // Remove from list after delay
      setTimeout(() => {
        setUploadingFiles(prev => prev.filter(f => f.id !== uf.id))
        URL.revokeObjectURL(uf.preview)
      }, 2000)

    } catch (err: any) {
      setUploadingFiles(prev => prev.map(f =>
        f.id === uf.id ? { ...f, status: 'error', error: err.response?.data?.error || 'Upload failed' } : f
      ))
    }
  }

  const removeFile = (id: string) => {
    setUploadingFiles(prev => {
      const file = prev.find(f => f.id === id)
      if (file) URL.revokeObjectURL(file.preview)
      return prev.filter(f => f.id !== id)
    })
  }

  const successCount = uploadingFiles.filter(f => f.status === 'success').length
  const totalCount = uploadingFiles.length

  return (
    <div className="w-full">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          relative border-2 border-dashed rounded-lg p-8 text-center transition-all
          ${isDragging ? 'border-white bg-white/5' : 'border-zinc-700 hover:border-zinc-500'}
          ${isUploading ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
        `}
      >
        <input
          type="file"
          accept={acceptedTypes}
          onChange={handleFileSelect}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={isUploading}
          multiple={type === 'image'} // Only allow multiple for images
        />

        <div className="space-y-4">
          <div className="flex justify-center">
            {type === 'image' ? (
              <ImageIcon size={48} className="text-zinc-500" />
            ) : (
              <Video size={48} className="text-zinc-500" />
            )}
          </div>
          <div>
            <p className="text-lg font-medium">
              {type === 'image'
                ? `Drop images here or click to browse (1-${maxFiles})`
                : 'Drop video here or click to browse'
              }
            </p>
            <p className="text-sm text-gray-400 mt-2">
              {type === 'image' ? 'JPG, PNG, WebP, AVIF, GIF' : 'MP4, WebM, MOV'} - Max {maxSizeMB}MB each
            </p>
          </div>
        </div>
      </div>

      {/* Upload Progress List */}
      <AnimatePresence>
        {uploadingFiles.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4 space-y-2"
          >
            {/* Summary bar */}
            {totalCount > 1 && (
              <div className="flex justify-between items-center text-sm text-gray-400 mb-2">
                <span>Uploading {totalCount} file{totalCount > 1 ? 's' : ''}</span>
                <span>{successCount}/{totalCount} complete</span>
              </div>
            )}

            {uploadingFiles.map((uf) => (
              <motion.div
                key={uf.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex items-center gap-3 bg-zinc-800 rounded-lg p-3"
              >
                {/* Thumbnail */}
                {type === 'image' ? (
                  <img
                    src={uf.preview}
                    alt=""
                    className="w-12 h-12 object-cover rounded"
                  />
                ) : (
                  <video
                    src={uf.preview}
                    className="w-12 h-12 object-cover rounded"
                  />
                )}

                {/* File info and progress */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{uf.file.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    {uf.status === 'uploading' && (
                      <>
                        <div className="flex-1 bg-zinc-700 rounded-full h-1.5">
                          <motion.div
                            className="bg-white h-1.5 rounded-full"
                            initial={{ width: 0 }}
                            animate={{ width: `${uf.progress}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-400">{uf.progress}%</span>
                      </>
                    )}
                    {uf.status === 'pending' && (
                      <span className="text-xs text-gray-400">Waiting...</span>
                    )}
                    {uf.status === 'success' && (
                      <span className="text-xs text-green-500 flex items-center gap-1">
                        <CheckCircle size={12} /> Uploaded
                      </span>
                    )}
                    {uf.status === 'error' && (
                      <span className="text-xs text-red-500 flex items-center gap-1">
                        <AlertCircle size={12} /> {uf.error}
                      </span>
                    )}
                  </div>
                </div>

                {/* Status/Remove button */}
                <div className="flex-shrink-0">
                  {uf.status === 'uploading' ? (
                    <Loader className="animate-spin text-gray-400" size={20} />
                  ) : uf.status === 'success' ? (
                    <CheckCircle className="text-green-500" size={20} />
                  ) : uf.status === 'error' ? (
                    <button
                      onClick={() => removeFile(uf.id)}
                      className="text-red-500 hover:text-red-400"
                    >
                      <X size={20} />
                    </button>
                  ) : (
                    <div className="w-5 h-5 rounded-full border-2 border-gray-500" />
                  )}
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 text-sm rounded-lg"
        >
          {error}
        </motion.div>
      )}
    </div>
  )
}
