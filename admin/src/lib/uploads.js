import axios from 'axios'
import { api, assetUrl } from './api'

export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
export const MAX_FILES_PER_REQUEST = 20
export const DROPZONE_ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/avif': ['.avif'],
}

/** Client-side guardrails mirroring the server contract (10 MB, image types). */
export function validateImageFile(file) {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return `${file.name}: unsupported type (JPEG, PNG, WebP or AVIF only)`
  }
  if (file.size > MAX_FILE_BYTES) {
    return `${file.name}: larger than 10 MB`
  }
  return null
}

function normalise(entry, file) {
  return {
    key: entry?.key || entry?.Key || '',
    url: assetUrl(entry?.publicUrl || entry?.url || ''),
    filename: entry?.filename || file?.name || '',
    size: entry?.size ?? file?.size ?? 0,
    contentType: entry?.contentType || file?.type || '',
  }
}

async function presign(files, folder) {
  try {
    const { data } = await api.post('/admin/uploads/presign', {
      folder,
      files: files.map((f) => ({ filename: f.name, contentType: f.type, size: f.size })),
    })
    const list = Array.isArray(data) ? data : data?.files
    return Array.isArray(list) ? list : null
  } catch {
    return null
  }
}

/**
 * Presigned-PUT upload with a multipart fallback for local/dev servers that
 * have no S3 configured. `onProgress(index, percent)` drives the per-file bars.
 */
export async function uploadFiles(files, { folder = 'products', onProgress } = {}) {
  const list = Array.from(files).slice(0, MAX_FILES_PER_REQUEST)
  if (!list.length) return []
  const targets = await presign(list, folder)
  const uploaded = []

  for (let i = 0; i < list.length; i += 1) {
    const file = list[i]
    const target = targets?.[i]
    const report = (event) => {
      if (!onProgress || !event.total) return
      onProgress(i, Math.min(100, Math.round((event.loaded / event.total) * 100)))
    }

    if (target?.uploadUrl) {
      await axios.put(target.uploadUrl, file, {
        headers: { 'Content-Type': file.type },
        onUploadProgress: report,
      })
      uploaded.push(normalise(target, file))
    } else {
      const form = new FormData()
      form.append('file', file)
      form.append('folder', folder)
      const { data } = await api.post('/admin/uploads/direct', form, { onUploadProgress: report })
      uploaded.push(normalise(Array.isArray(data) ? data[0] : data, file))
    }
    onProgress?.(i, 100)
  }

  return uploaded
}

export function deleteUpload(key) {
  return api.delete('/admin/uploads', { data: { key } })
}
