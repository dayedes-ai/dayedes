import { useState } from 'react'
import { Button, EmptyState, Input, Modal, Skeleton } from '@/components'
import { assetUrl } from '@/lib/api'
import { useDebounced } from '@/lib/hooks'
import { useMediaLibrary } from '../api'
import styles from '../products.module.css'

/** "Pick from media library" modal used by the product media panel. */
export default function MediaLibraryPicker({ open, onClose, onSelect }) {
  const [term, setTerm] = useState('')
  const [selected, setSelected] = useState([])
  const debounced = useDebounced(term, 300)
  const { data, isPending } = useMediaLibrary({ q: debounced, limit: 40 })
  const rows = data?.rows || []

  function toggle(item) {
    setSelected((prev) =>
      prev.some((entry) => entry.key === item.key)
        ? prev.filter((entry) => entry.key !== item.key)
        : [...prev, item],
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Media library"
      description="Reuse an image that is already uploaded."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!selected.length}
            onClick={() => {
              onSelect(selected)
              setSelected([])
              onClose()
            }}
          >
            Add {selected.length || ''} image{selected.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <Input
        label="Search"
        placeholder="Filename"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
      />
      <div style={{ height: 'var(--space-4)' }} />
      {isPending ? (
        <div className={styles.libraryGrid}>
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} height={140} />
          ))}
        </div>
      ) : rows.length ? (
        <div className={styles.libraryGrid}>
          {rows.map((item) => {
            const isSelected = selected.some((entry) => entry.key === item.key)
            return (
              <button
                key={item.key || item.url}
                type="button"
                className={`${styles.libraryItem} ${isSelected ? styles.libraryItemSelected : ''}`}
                aria-pressed={isSelected}
                onClick={() => toggle(item)}
              >
                <img src={assetUrl(item.url)} alt={item.filename || ''} className={styles.libraryImg} />
              </button>
            )
          })}
        </div>
      ) : (
        <EmptyState title="Nothing in the library yet" description="Upload images to reuse them here." />
      )}
    </Modal>
  )
}
