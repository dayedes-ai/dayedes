import { useMemo, useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import toast from 'react-hot-toast'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dropzone,
  EmptyState,
  UploadErrors,
  UploadProgress,
} from '@/components'
import { ChevronLeftIcon, ChevronRightIcon, DragIcon, ImageIcon, StarIcon, TrashIcon } from '@/icons'
import { assetUrl } from '@/lib/api'
import { DROPZONE_ACCEPT, MAX_FILE_BYTES } from '@/lib/uploads'
import useUploader from '@/lib/useUploader'
import { useDeleteImage, useReorderImages } from '../api'
import MediaLibraryPicker from './MediaLibraryPicker'
import styles from '../products.module.css'

function SortableImage({ image, index, count, onMove, onSetPrimary, onAlt, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: image.uid,
  })
  const style = { transform: CSS.Translate.toString(transform), transition }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${styles.mediaCard} ${isDragging ? styles.mediaCardDragging : ''} ${
        image.isPrimary ? styles.mediaPrimary : ''
      }`}
    >
      <div className={styles.mediaThumbWrap}>
        <img src={assetUrl(image.url)} alt={image.alt || ''} className={styles.mediaThumb} />
        {image.isPrimary ? (
          <span className={styles.mediaBadge}>
            <Badge tone="accent">Primary</Badge>
          </span>
        ) : null}
        <button
          type="button"
          className={styles.mediaHandle}
          aria-label={`Reorder image ${index + 1}`}
          {...attributes}
          {...listeners}
        >
          <DragIcon size={14} />
        </button>
      </div>
      <div className={styles.mediaBody}>
        <input
          className={styles.altInput}
          value={image.alt || ''}
          placeholder="Alt text"
          aria-label={`Alt text for image ${index + 1}`}
          onChange={(event) => onAlt(image.uid, event.target.value)}
        />
        <div className={styles.mediaActions}>
          <Button
            size="sm"
            iconOnly
            variant="ghost"
            aria-label={`Move image ${index + 1} earlier`}
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
          >
            <ChevronLeftIcon size={13} />
          </Button>
          <Button
            size="sm"
            iconOnly
            variant="ghost"
            aria-label={`Move image ${index + 1} later`}
            disabled={index === count - 1}
            onClick={() => onMove(index, index + 1)}
          >
            <ChevronRightIcon size={13} />
          </Button>
          <Button
            size="sm"
            iconOnly
            variant="ghost"
            aria-label={`Set image ${index + 1} as primary`}
            disabled={image.isPrimary}
            onClick={() => onSetPrimary(image.uid)}
          >
            <StarIcon size={13} />
          </Button>
          <Button
            size="sm"
            iconOnly
            variant="ghost"
            aria-label={`Delete image ${index + 1}`}
            onClick={() => onDelete(image)}
          >
            <TrashIcon size={13} />
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * Product media: drag & drop upload (presigned PUT), reorderable thumbnail grid
 * (@dnd-kit, pointer + keyboard + explicit move buttons), primary image,
 * alt text, delete-with-confirm and the media-library picker.
 */
export default function MediaPanel({ images = [], onChange, productId }) {
  const [pendingDelete, setPendingDelete] = useState(null)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const reorder = useReorderImages(productId)
  const removeImage = useDeleteImage(productId)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const items = useMemo(
    () =>
      images.map((image, index) => ({
        ...image,
        uid: image.id || image.key || `local-${index}-${image.url}`,
        position: index,
      })),
    [images],
  )

  const uploader = useUploader({
    folder: 'products',
    onUploaded: (uploaded) => {
      append(
        uploaded.map((file) => ({
          key: file.key,
          url: file.url,
          alt: '',
          isPrimary: false,
        })),
      )
    },
  })

  function commit(next) {
    const normalised = next.map((image, index) => ({
      ...image,
      position: index,
      isPrimary: next.some((img) => img.isPrimary) ? !!image.isPrimary : index === 0,
    }))
    onChange(normalised)
    return normalised
  }

  function append(newImages) {
    commit([...items, ...newImages])
  }

  function move(from, to) {
    if (to < 0 || to >= items.length) return
    const next = commit(arrayMove(items, from, to))
    persistOrder(next)
  }

  function persistOrder(next) {
    if (!productId) return
    const ids = next.map((image) => image.id).filter(Boolean)
    if (ids.length !== next.length) return // contains not-yet-saved images
    reorder.mutate(ids, {
      onSuccess: () => toast.success('Image order saved'),
    })
  }

  function onDragEnd(event) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const from = items.findIndex((image) => image.uid === active.id)
    const to = items.findIndex((image) => image.uid === over.id)
    const next = commit(arrayMove(items, from, to))
    persistOrder(next)
  }

  return (
    <Card
      title="Media"
      subtitle="Drag to reorder. The first image is the storefront thumbnail unless another is starred."
      actions={
        <Button size="sm" onClick={() => setLibraryOpen(true)}>
          Pick from media library
        </Button>
      }
    >
      <Dropzone
        onFiles={uploader.upload}
        accept={DROPZONE_ACCEPT}
        maxSize={MAX_FILE_BYTES}
        disabled={uploader.uploading}
        title="Drag & drop product images"
        hint="JPEG, PNG, WebP or AVIF · up to 10 MB each · or click to browse"
        icon={<ImageIcon size={22} />}
      />
      <UploadProgress items={uploader.items} />
      <UploadErrors errors={uploader.errors} />

      {items.length ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((image) => image.uid)} strategy={rectSortingStrategy}>
            <div className={styles.mediaGrid}>
              {items.map((image, index) => (
                <SortableImage
                  key={image.uid}
                  image={image}
                  index={index}
                  count={items.length}
                  onMove={move}
                  onSetPrimary={(uid) =>
                    commit(items.map((img) => ({ ...img, isPrimary: img.uid === uid })))
                  }
                  onAlt={(uid, alt) => commit(items.map((img) => (img.uid === uid ? { ...img, alt } : img)))}
                  onDelete={setPendingDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      ) : (
        <EmptyState
          icon={<ImageIcon size={20} />}
          title="No images yet"
          description="Drop files above or pick from the media library."
        />
      )}

      <MediaLibraryPicker
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onSelect={(selected) =>
          append(selected.map((item) => ({ key: item.key, url: item.url, alt: '', isPrimary: false })))
        }
      />

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this image?"
        description="The image is removed from the product. This cannot be undone."
        confirmLabel="Delete image"
        loading={removeImage.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (pendingDelete.id && productId) {
            await removeImage.mutateAsync(pendingDelete.id)
          }
          commit(items.filter((image) => image.uid !== pendingDelete.uid))
          setPendingDelete(null)
          toast.success('Image removed')
        }}
      />
    </Card>
  )
}
