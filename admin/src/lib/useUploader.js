import { useCallback, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { uploadFiles, validateImageFile } from './uploads'

/**
 * Shared upload state machine for every dropzone: client-side validation,
 * per-file progress and error surfacing.
 */
export default function useUploader({ folder = 'products', onUploaded } = {}) {
  const [items, setItems] = useState([])
  const [errors, setErrors] = useState([])
  const [uploading, setUploading] = useState(false)
  const counter = useRef(0)

  const upload = useCallback(
    async (files, rejections = []) => {
      const rejectionMessages = (rejections || []).map(
        (r) => `${r.file?.name || 'File'}: ${r.errors?.[0]?.message || 'rejected'}`,
      )
      const valid = []
      const invalid = [...rejectionMessages]
      for (const file of files) {
        const problem = validateImageFile(file)
        if (problem) invalid.push(problem)
        else valid.push(file)
      }
      setErrors(invalid)
      if (!valid.length) return []

      const batchId = counter.current
      counter.current += 1
      const tracked = valid.map((file, index) => ({
        id: `${batchId}-${index}`,
        name: file.name,
        percent: 0,
        error: false,
      }))
      setItems(tracked)
      setUploading(true)

      try {
        const uploaded = await uploadFiles(valid, {
          folder,
          onProgress: (index, percent) => {
            setItems((prev) =>
              prev.map((item) => (item.id === `${batchId}-${index}` ? { ...item, percent } : item)),
            )
          },
        })
        onUploaded?.(uploaded)
        toast.success(`${uploaded.length} file${uploaded.length === 1 ? '' : 's'} uploaded`)
        setTimeout(() => setItems([]), 600)
        return uploaded
      } catch (error) {
        setItems((prev) => prev.map((item) => ({ ...item, error: true })))
        setErrors([error.message || 'Upload failed'])
        toast.error(error.message || 'Upload failed')
        return []
      } finally {
        setUploading(false)
      }
    },
    [folder, onUploaded],
  )

  const clear = useCallback(() => {
    setItems([])
    setErrors([])
  }, [])

  return { upload, items, errors, uploading, clear }
}
