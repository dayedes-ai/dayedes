import { Card, EmptyState, Skeleton } from '@/components'
import { formatNumber } from '@/lib/format'
import styles from '../import.module.css'

function Summary({ summary = {} }) {
  const cards = [
    { key: 'create', label: 'To create' },
    { key: 'update', label: 'To update' },
    { key: 'skip', label: 'Skipped' },
    { key: 'error', label: 'Errors' },
  ]
  return (
    <div className={styles.summaryGrid}>
      {cards.map((card) => (
        <div className={styles.summaryCard} key={card.key}>
          <div className={styles.summaryLabel}>{card.label}</div>
          <div className={styles.summaryValue}>{formatNumber(summary[card.key] ?? 0)}</div>
        </div>
      ))}
    </div>
  )
}

export default function StepPreview({ preview, loading }) {
  if (loading) return <Skeleton height={320} />
  if (!preview) return <EmptyState title="Nothing validated yet" />

  const sample = preview.sample || []
  const columns = preview.columns || Object.keys(sample[0] || {})
  const errors = preview.errors || []
  const valid = (preview.summary?.create ?? 0) + (preview.summary?.update ?? 0)

  return (
    <Card
      title="3. Validation preview"
      subtitle={`${formatNumber(preview.totalRows ?? sample.length)} row(s) analysed — nothing has been written yet.`}
    >
      <Summary summary={preview.summary} />

      {sample.length ? (
        <div className={styles.sampleScroll}>
          <table className={styles.sampleTable}>
            <thead>
              <tr>
                <th>#</th>
                {columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sample.map((row, index) => (
                <tr key={row.__row ?? index}>
                  <td>{row.__row ?? index + 2}</td>
                  {columns.map((column) => (
                    <td key={column}>{String(row[column] ?? '')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No sample rows returned" />
      )}

      {errors.length ? (
        <>
          <h3 style={{ margin: 'var(--space-5) 0 var(--space-2)' }}>
            {formatNumber(errors.length)} row error(s)
          </h3>
          <div className={styles.errorList}>
            {errors.map((error, index) => (
              <div className={styles.errorRow} key={`${error.row}-${error.field}-${index}`}>
                <span className={styles.errorRowNum}>Row {error.row}</span>
                <span className={styles.errorField}>{error.field || '—'}</span>
                <span>{error.message}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {valid === 0 ? (
        <div className={styles.blocked} role="alert">
          There are no valid rows to import. Fix the errors above, re-export your CSV and try again.
        </div>
      ) : null}
    </Card>
  )
}
