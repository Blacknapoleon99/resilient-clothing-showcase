import { Hono } from 'hono'
import { requireManager } from '../middleware/auth'
import { generateId } from '../utils/auth'
import type { AppEnv } from '../types/app'

export const uploadRoutes = new Hono<AppEnv>()

// Helper to get file extension
function getExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || ''
}

// Helper to validate file type
function validateFileType(mimeType: string, type: 'image' | 'video'): boolean {
  if (type === 'image') {
    return ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif', 'image/gif'].includes(mimeType)
  }
  if (type === 'video') {
    return ['video/mp4', 'video/webm', 'video/quicktime'].includes(mimeType)
  }
  return false
}

function resolveMediaBaseUrl(c: any): string {
  const requestOrigin = new URL(c.req.url).origin
  if (requestOrigin) {
    return requestOrigin
  }

  const configuredOrigin = c.env.API_URL?.trim()
  if (configuredOrigin) {
    return configuredOrigin.replace(/\/+$/, '')
  }

  return 'http://localhost:8787'
}

function getUploadedFile(formData: FormData): File | null {
  const entry = formData.get('file')
  if (!entry || typeof entry === 'string') {
    return null
  }

  return entry
}

// POST /upload/image - Upload single image
uploadRoutes.post('/image', ...requireManager, async (c) => {
  try {
    const formData = await c.req.formData()
    const file = getUploadedFile(formData)

    if (!file) {
      return c.json({ success: false, error: 'No file provided' }, 400)
    }

    // Validate file type
    if (!validateFileType(file.type, 'image')) {
      return c.json({
        success: false,
        error: 'Invalid file type. Allowed: JPG, PNG, WebP, AVIF, GIF'
      }, 400)
    }

    // Validate file size (max 50MB)
    if (file.size > 50 * 1024 * 1024) {
      return c.json({ success: false, error: 'File too large. Max 50MB' }, 400)
    }

    const user = c.get('user') as any
    const ext = getExtension(file.name)
    const filename = `${generateId('img')}.${ext}`

    // Upload to R2 with explicit content type
    // Stream directly to avoid memory buffering issues

    // Determine content type - PRIORITIZE extension
    const extToMime: Record<string, string> = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'webp': 'image/webp',
      'gif': 'image/gif',
      'avif': 'image/avif',
      'mp4': 'video/mp4',
      'webm': 'video/webm',
      'mov': 'video/quicktime',
    }
    const contentType = extToMime[ext] || file.type || 'application/octet-stream'

    // Use arrayBuffer - more reliable with R2 than stream
    const buffer = await file.arrayBuffer()

    // Debug: Check buffer integrity
    const bufferView = new Uint8Array(buffer)
    const first8Bytes = Array.from(bufferView.slice(0, 8)).map(b => b.toString(16).padStart(2, '0')).join(' ')

    // PNG magic: 89 50 4E 47 0D 0A 1A 0A
    // JPEG magic: FF D8 FF
    console.log(`[UPLOAD DEBUG] File: ${file.name}, Size: ${file.size}, Buffer: ${buffer.byteLength}, First8: ${first8Bytes}`)

    if (buffer.byteLength === 0) {
      console.error('[UPLOAD ERROR] Buffer is empty!')
      return c.json({ success: false, error: 'File data is empty' }, 400)
    }

    await c.env.IMAGES.put(filename, buffer, {
      httpMetadata: {
        contentType: contentType,
      },
      customMetadata: {
        originalMimeType: file.type || 'unknown',
        originalName: file.name,
      },
    })

    // Verify the upload worked by checking if we can get it back
    const verifyObj = await c.env.IMAGES.head(filename)
    const uploadedSize = verifyObj?.size || 0

    // Generate URL - prefer request origin, then configured API_URL, then localhost
    const baseUrl = resolveMediaBaseUrl(c)
    const url = `${baseUrl}/media/${filename}`

    // Save to database
    const mediaId = generateId('media')
    await c.env.DB.prepare(
      `INSERT INTO media_library 
       (id, filename, original_name, type, mime_type, size, url, uploaded_by) 
       VALUES (?, ?, ?, 'image', ?, ?, ?, ?)`
    ).bind(
      mediaId,
      filename,
      file.name,
      file.type,
      file.size,
      url,
      user?.userId || null
    ).run()

    return c.json({
      success: true,
      data: {
        id: mediaId,
        filename,
        originalName: file.name,
        type: 'image',
        mimeType: file.type,
        size: file.size,
        url,
        debug: {
          method: 'arrayBuffer',
          inputSize: file.size,
          bufferSize: buffer.byteLength,
          r2Size: uploadedSize,
          first8Bytes: first8Bytes,
          contentType: contentType
        }
      },
    }, 201)
  } catch (error: any) {
    console.error('Image upload error:', error)
    return c.json({ success: false, error: 'Failed to upload image' }, 500)
  }
})

// POST /upload/video - Upload single video
uploadRoutes.post('/video', ...requireManager, async (c) => {
  try {
    const formData = await c.req.formData()
    const file = getUploadedFile(formData)

    if (!file) {
      return c.json({ success: false, error: 'No file provided' }, 400)
    }

    // Validate file type
    if (!validateFileType(file.type, 'video')) {
      return c.json({
        success: false,
        error: 'Invalid file type. Allowed: MP4, WebM, MOV'
      }, 400)
    }

    // Validate file size (max 50MB)
    if (file.size > 50 * 1024 * 1024) {
      return c.json({ success: false, error: 'File too large. Max 50MB' }, 400)
    }

    const user = c.get('user') as any
    const ext = getExtension(file.name)
    const filename = `${generateId('vid')}.${ext}`

    // Upload to R2 with explicit content type
    const arrayBuffer = await file.arrayBuffer()

    // Determine content type from extension as fallback
    const extToMime: Record<string, string> = {
      'mp4': 'video/mp4',
      'webm': 'video/webm',
      'mov': 'video/quicktime',
    }
    const contentType = extToMime[ext] || file.type || 'application/octet-stream'

    await c.env.IMAGES.put(filename, arrayBuffer, {
      httpMetadata: {
        contentType: contentType,
      },
      customMetadata: {
        originalMimeType: file.type || 'unknown',
        originalName: file.name,
      },
    })

    // Generate URL - prefer request origin, then configured API_URL, then localhost
    const baseUrl = resolveMediaBaseUrl(c)
    const url = `${baseUrl}/media/${filename}`

    // Save to database
    const mediaId = generateId('media')
    await c.env.DB.prepare(
      `INSERT INTO media_library 
       (id, filename, original_name, type, mime_type, size, url, uploaded_by) 
       VALUES (?, ?, ?, 'video', ?, ?, ?, ?)`
    ).bind(
      mediaId,
      filename,
      file.name,
      file.type,
      file.size,
      url,
      user?.userId || null
    ).run()

    return c.json({
      success: true,
      data: {
        id: mediaId,
        filename,
        originalName: file.name,
        type: 'video',
        mimeType: file.type,
        size: file.size,
        url,
      },
    }, 201)
  } catch (error: any) {
    console.error('Video upload error:', error)
    return c.json({ success: false, error: 'Failed to upload video' }, 500)
  }
})

// GET /upload/media - List all media
uploadRoutes.get('/media', ...requireManager, async (c) => {
  try {
    const type = c.req.query('type') // 'image' or 'video'

    let query = 'SELECT * FROM media_library'
    const params: any[] = []

    if (type) {
      query += ' WHERE type = ?'
      params.push(type)
    }

    query += ' ORDER BY created_at DESC LIMIT 100'

    const { results } = await c.env.DB.prepare(query).bind(...params).all()

    const media = results.map((m: any) => ({
      id: m.id,
      filename: m.filename,
      originalName: m.original_name,
      type: m.type,
      mimeType: m.mime_type,
      size: m.size,
      url: m.url,
      thumbnailUrl: m.thumbnail_url,
      uploadedBy: m.uploaded_by,
      createdAt: m.created_at,
    }))

    return c.json({ success: true, data: media })
  } catch (error) {
    console.error('Get media error:', error)
    return c.json({ success: false, error: 'Failed to fetch media' }, 500)
  }
})

// DELETE /upload/media/:id - Delete media file
uploadRoutes.delete('/media/:id', ...requireManager, async (c) => {
  try {
    const id = c.req.param('id')

    // Get media info
    const media = await c.env.DB.prepare(
      'SELECT filename FROM media_library WHERE id = ?'
    ).bind(id).first() as any

    if (!media) {
      return c.json({ success: false, error: 'Media not found' }, 404)
    }

    // Delete from R2
    await c.env.IMAGES.delete(media.filename)

    // Delete from database
    await c.env.DB.prepare(
      'DELETE FROM media_library WHERE id = ?'
    ).bind(id).run()

    return c.json({ success: true, message: 'Media deleted successfully' })
  } catch (error) {
    console.error('Delete media error:', error)
    return c.json({ success: false, error: 'Failed to delete media' }, 500)
  }
})
