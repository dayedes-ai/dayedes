import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  ConfirmDialog,
  Dropzone,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterSearch,
  Input,
  PageHeader,
  Skeleton,
  UploadErrors,
  UploadProgress,
} from '@/components'
import { CopyIcon, ImageIcon, TrashIcon } from '@/icons'
import { assetUrl } from '@/lib/api'
import { formatBytes, formatDate } from '@/lib/format'
import { useDebounced, useUrlFilters } from '@/lib/hooks'
import { DROPZONE_ACCEPT, MAX_FILE_BYTES } from '@/lib/uploads'
import useUploader from '@/lib/useUploader'
import { mediaKeys, useDeleteMedia, useMediaInfinite } from '../api'
import styles from '../media.module.css'

export default function MediaLibrary() {
  const [filters, setFilters] = useUrlFilters({ q: '' })
  const debounced = useDebounced(filters.q, 300)
  const queryClient = useQueryClient()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('media.write')
  const [pendingDelete, setPendingDelete] = useState(null)
  const sentinelRef = useRef(null)

  const query = useMediaInfinite({ q: debounced })
  const remove = useDeleteMedia()
  const uploader = useUploader({
    folder: 'library',
    onUploaded: () => queryClient.invalidateQueries({ queryKey: mediaKeys.all }),
  })

  const rows = useMemo(
    () => (query.data?.pages || []).flatMap((page) => page.rows),
    [query.data],
  )

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query
  useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasNextPage) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isFetchingNextPage) fetchNextPage()
      },
      { rootMargin: '200px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  async function copyUrl(url) {
    const absolute = assetUrl(url)
    try {
      await navigator.clipboard.writeText(absolute)
      toast.success('URL copied')
    } catch {
      toast.error('Could not copy — copy it from the address bar instead')
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="Media library"
        description="Every uploaded asset. Drop new files anywhere in the zone below."
      />

      {canWrite ? (
        <>
          <Dropzone
            onFiles={uploader.upload}
            accept={DROPZONE_ACCEPT}
            maxSize={MAX_FILE_BYTES}
            disabled={uploader.uploading}
            compact
            title="Drag & drop images to upload"
            hint="JPEG, PNG, WebP, AVIF · up to 10 MB each"
            icon={<ImageIcon size={20} />}
          />
          <UploadProgress items={uploader.items} />
          <UploadErrors errors={uploader.errors} />
          <div style={{ height: 'var(--space-4)' }} />
        </>
      ) : null}

      <FilterBar>
        <FilterSearch>
          <Input
            label="Search"
            placeholder="Filename"
            value={filters.q}
            onChange={(event) => setFilters({ q: event.target.value })}
          />
        </FilterSearch>
      </FilterBar>

      {query.error ? <ErrorState error={query.error} onRetry={query.refetch} /> : null}

      {query.isPending ? (
        <div className={styles.grid}>
          {Array.from({ length: 12 }).map((_, index) => (
            <Skeleton key={index} height={200} />
          ))}
        </div>
      ) : rows.length ? (
        <div className={styles.grid}>
          {rows.map((item) => (
            <figure className={styles.item} key={item.key || item.url}>
              <div className={styles.thumbWrap}>
                <img src={assetUrl(item.url)} alt={item.filename || ''} className={styles.thumb} loading="lazy" />
              </div>
              <figcaption className={styles.body}>
                <span className={styles.name} title={item.filename}>
                  {item.filename || item.key}
                </span>
                <span className={styles.meta}>
                  {formatBytes(item.size)} · {formatDate(item.createdAt)}
                </span>
              </figcaption>
              <div className={styles.actions}>
                <Button size="sm" variant="ghost" onClick={() => copyUrl(item.url)}>
                  <CopyIcon size={13} />
                  Copy URL
                </Button>
                {canWrite ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={`Delete ${item.filename || item.key}`}
                    onClick={() => setPendingDelete(item)}
                  >
                    <TrashIcon size={13} />
                  </Button>
                ) : null}
              </div>
            </figure>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<ImageIcon size={20} />}
          title="No media yet"
          description="Upload product photography to build the library."
        />
      )}

      <div className={styles.sentinel} ref={sentinelRef}>
        {isFetchingNextPage ? 'Loading more…' : hasNextPage ? '' : rows.length ? 'End of library' : ''}
      </div>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this file?"
        description="Products still referencing it will show a broken image."
        confirmLabel="Delete file"
        loading={remove.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.key)
          setPendingDelete(null)
        }}
      />
    </>
  )
}
