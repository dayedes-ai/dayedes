import { ChevronDownIcon, ChevronUpIcon } from '@/icons'
import Checkbox from './Checkbox'
import EmptyState from './EmptyState'
import ErrorState from './ErrorState'
import Skeleton from './Skeleton'
import styles from './table.module.css'

/**
 * The single table used by every module.
 *
 * columns: `[{ key, header, width, align, sortable, render(row, index), className }]`
 * Handles: sticky header, sorting, row selection, loading skeleton, error retry,
 * empty state, totals row and an optional footer (pagination).
 */
export default function DataTable({
  columns = [],
  rows = [],
  getRowId = (row) => row.id,
  loading = false,
  error = null,
  onRetry,
  empty,
  emptyTitle = 'No results',
  emptyDescription,
  selectable = false,
  selectedIds = [],
  onToggleRow,
  onToggleAll,
  sort = null,
  onSort,
  onRowClick,
  totals = null,
  skeletonRows = 8,
  maxHeight,
  footer,
  caption,
}) {
  const colCount = columns.length + (selectable ? 1 : 0)
  const allSelected = rows.length > 0 && selectedIds.length === rows.length
  const someSelected = selectedIds.length > 0 && !allSelected

  function alignClass(align) {
    if (align === 'right') return styles.right
    if (align === 'center') return styles.center
    if (align === 'numeric') return styles.numeric
    return ''
  }

  function renderState() {
    if (loading) {
      return Array.from({ length: skeletonRows }).map((_, rowIndex) => (
        <tr key={`skeleton-${rowIndex}`}>
          {selectable ? (
            <td className={styles.checkCell}>
              <Skeleton width={16} height={16} />
            </td>
          ) : null}
          {columns.map((column) => (
            <td key={column.key}>
              <Skeleton width={`${45 + ((rowIndex + column.key.length) % 5) * 10}%`} />
            </td>
          ))}
        </tr>
      ))
    }
    if (error) {
      return (
        <tr>
          <td colSpan={colCount} className={styles.stateCell}>
            <ErrorState error={error} onRetry={onRetry} />
          </td>
        </tr>
      )
    }
    if (!rows.length) {
      return (
        <tr>
          <td colSpan={colCount} className={styles.stateCell}>
            {empty || <EmptyState title={emptyTitle} description={emptyDescription} />}
          </td>
        </tr>
      )
    }
    return null
  }

  const stateRows = renderState()

  return (
    <div className={styles.wrap}>
      <div className={styles.scroll} style={maxHeight ? { '--table-max-height': maxHeight } : undefined}>
        <table className={styles.table}>
          {caption ? <caption className="dyd-visually-hidden">{caption}</caption> : null}
          <thead>
            <tr>
              {selectable ? (
                <th className={styles.checkCell} scope="col">
                  <Checkbox
                    checked={allSelected}
                    indeterminate={someSelected}
                    onChange={() => onToggleAll?.()}
                    aria-label={allSelected ? 'Clear selection' : 'Select all rows'}
                  />
                </th>
              ) : null}
              {columns.map((column) => {
                const active = sort?.key === column.key
                return (
                  <th
                    key={column.key}
                    scope="col"
                    style={column.width ? { width: column.width } : undefined}
                    className={alignClass(column.align)}
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {column.sortable && onSort ? (
                      <button
                        type="button"
                        className={`${styles.sortButton} ${active ? styles.sortActive : ''}`}
                        onClick={() => onSort(column.key)}
                      >
                        {column.header}
                        {active ? (
                          sort.dir === 'asc' ? (
                            <ChevronUpIcon size={12} />
                          ) : (
                            <ChevronDownIcon size={12} />
                          )
                        ) : null}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {stateRows ||
              rows.map((row, index) => {
                const id = getRowId(row, index)
                const selected = selectedIds.includes(id)
                return (
                  <tr
                    key={id ?? index}
                    className={`${selected ? styles.rowSelected : ''} ${onRowClick ? styles.clickable : ''}`}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            if (event.key === 'Enter' && event.target === event.currentTarget) onRowClick(row)
                          }
                        : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                  >
                    {selectable ? (
                      <td
                        className={styles.checkCell}
                        onClick={(event) => event.stopPropagation()}
                        role="presentation"
                      >
                        <Checkbox
                          checked={selected}
                          onChange={() => onToggleRow?.(id)}
                          aria-label={`Select row ${index + 1}`}
                        />
                      </td>
                    ) : null}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={`${alignClass(column.align)} ${column.className || ''}`}
                      >
                        {column.render ? column.render(row, index) : (row[column.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                )
              })}
            {totals && !stateRows ? (
              <tr className={styles.totalsRow}>
                {selectable ? <td /> : null}
                {columns.map((column, index) => (
                  <td key={column.key} className={alignClass(column.align)}>
                    {totals[column.key] ?? (index === 0 ? 'Totals' : '')}
                  </td>
                ))}
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  )
}

export { styles as tableStyles }
