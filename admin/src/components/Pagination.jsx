import { ChevronLeftIcon, ChevronRightIcon } from '@/icons'
import { PAGE_SIZES } from '@/lib/constants'
import Button from './Button'
import styles from './table.module.css'

export default function Pagination({
  page = 1,
  limit = 20,
  total = 0,
  pages,
  onPageChange,
  onLimitChange,
  disabled = false,
}) {
  const totalPages = pages || Math.max(1, Math.ceil(total / (limit || 1)))
  const first = total === 0 ? 0 : (page - 1) * limit + 1
  const last = Math.min(page * limit, total)

  return (
    <div className={styles.pagination}>
      <span className={styles.pageInfo}>
        {total === 0 ? 'No records' : `${first}–${last} of ${total}`}
      </span>
      <div className={styles.pageControls}>
        {onLimitChange ? (
          <label className={styles.pageInfo}>
            <span className="dyd-visually-hidden">Rows per page</span>
            <select
              className={styles.limitSelect}
              value={limit}
              onChange={(event) => onLimitChange(Number(event.target.value))}
              disabled={disabled}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <Button
          size="sm"
          iconOnly
          aria-label="Previous page"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange?.(page - 1)}
        >
          <ChevronLeftIcon size={14} />
        </Button>
        <span className={styles.pageInfo}>
          Page {page} of {totalPages}
        </span>
        <Button
          size="sm"
          iconOnly
          aria-label="Next page"
          disabled={disabled || page >= totalPages}
          onClick={() => onPageChange?.(page + 1)}
        >
          <ChevronRightIcon size={14} />
        </Button>
      </div>
    </div>
  )
}
