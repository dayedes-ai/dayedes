import { Button, Card, EmptyState } from '@/components'
import { DownloadIcon } from '@/icons'
import { downloadCSV, toCSV } from '@/lib/csv'
import { formatNumber } from '@/lib/format'
import styles from '../import.module.css'

export default function StepResult({ result, type, onReset }) {
  if (!result) return <EmptyState title="Import not run yet" />

  const errors = result.errors || []
  const cards = [
    { key: 'created', label: 'Created' },
    { key: 'updated', label: 'Updated' },
    { key: 'skipped', label: 'Skipped' },
    { key: 'failed', label: 'Failed' },
  ]

  return (
    <Card
      title="4. Import complete"
      subtitle="The changes are live. Download the error report if any rows failed."
      actions={
        <Button size="sm" variant="secondary" onClick={onReset}>
          Run another import
        </Button>
      }
    >
      <div className={styles.summaryGrid}>
        {cards.map((card) => (
          <div className={styles.summaryCard} key={card.key}>
            <div className={styles.summaryLabel}>{card.label}</div>
            <div className={styles.summaryValue}>{formatNumber(result[card.key] ?? 0)}</div>
          </div>
        ))}
      </div>

      {errors.length ? (
        <>
          <Button
            onClick={() =>
              downloadCSV(
                `${type}-import-errors.csv`,
                toCSV(
                  [
                    { key: 'row', label: 'row' },
                    { key: 'field', label: 'field' },
                    { key: 'message', label: 'message' },
                  ],
                  errors,
                ),
              )
            }
          >
            <DownloadIcon size={14} />
            Download error CSV ({errors.length})
          </Button>
          <div className={styles.errorList} style={{ marginTop: 'var(--space-3)' }}>
            {errors.slice(0, 100).map((error, index) => (
              <div className={styles.errorRow} key={`${error.row}-${index}`}>
                <span className={styles.errorRowNum}>Row {error.row}</span>
                <span className={styles.errorField}>{error.field || '—'}</span>
                <span>{error.message}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <EmptyState title="No errors — every row imported cleanly" />
      )}
    </Card>
  )
}
