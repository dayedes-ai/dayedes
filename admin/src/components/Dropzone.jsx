import { useDropzone } from 'react-dropzone'
import { UploadIcon } from '@/icons'
import styles from './dnd.module.css'

/**
 * Drag-and-drop file zone. Always click-to-browse as well, and keyboard
 * reachable (react-dropzone renders a focusable region with an input).
 */
export default function Dropzone({
  onFiles,
  accept,
  maxSize,
  maxFiles = 20,
  multiple = true,
  disabled = false,
  compact = false,
  title = 'Drag & drop files here',
  hint = 'or click to browse',
  icon,
  children,
}) {
  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop: (accepted, rejections) => onFiles?.(accepted, rejections),
    accept,
    maxSize,
    maxFiles,
    multiple,
    disabled,
  })

  const classes = [
    styles.dropzone,
    compact ? styles.compact : '',
    isDragActive ? styles.active : '',
    isDragReject ? styles.reject : '',
    disabled ? styles.disabled : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div {...getRootProps({ className: classes, 'aria-disabled': disabled })}>
      <input {...getInputProps()} />
      {icon || <UploadIcon size={22} />}
      <span className={styles.dropTitle}>{isDragActive ? 'Drop to upload' : title}</span>
      <span className={styles.dropHint}>{hint}</span>
      {children}
    </div>
  )
}

/** Per-file progress bars shown under a Dropzone during upload. */
export function UploadProgress({ items = [] }) {
  if (!items.length) return null
  return (
    <div className={styles.progressList} aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className={styles.progressRow}>
          <span className={styles.progressName}>{item.name}</span>
          <span className={styles.progressPct}>{item.error ? 'Failed' : `${item.percent}%`}</span>
          <span className={styles.progressTrack}>
            <span className={styles.progressBar} style={{ width: `${item.error ? 100 : item.percent}%` }} />
          </span>
        </div>
      ))}
    </div>
  )
}

export function UploadErrors({ errors = [] }) {
  if (!errors.length) return null
  return (
    <ul className={styles.uploadError} role="alert">
      {errors.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  )
}
