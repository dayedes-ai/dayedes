import { Card, Select } from '@/components'
import { EXPECTED_COLUMNS, REQUIRED_COLUMNS } from '../api'
import styles from '../import.module.css'

/** Normalises a header so `Compare At Price` matches `compare_at_price`. */
function normalise(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function autoMap(type, headers) {
  const mapping = {}
  for (const expected of EXPECTED_COLUMNS[type] || []) {
    const match = headers.find((header) => normalise(header) === normalise(expected))
    mapping[expected] = match || ''
  }
  return mapping
}

export default function StepMapping({ type, headers, mapping, onChange }) {
  const expected = EXPECTED_COLUMNS[type] || []
  const required = REQUIRED_COLUMNS[type] || []
  const options = headers.map((header) => ({ value: header, label: header }))

  return (
    <Card
      title="2. Map columns"
      subtitle="We matched your headers automatically — correct anything that looks wrong."
    >
      <div className={styles.mapGrid}>
        {expected.map((column) => (
          <div className={styles.mapRow} key={column}>
            <span className={styles.mapLabel}>
              {column}
              {required.includes(column) ? <span className={styles.required}> *</span> : null}
            </span>
            <Select
              placeholder="— not mapped —"
              options={options}
              value={mapping[column] || ''}
              aria-label={`Source column for ${column}`}
              onChange={(event) => onChange({ ...mapping, [column]: event.target.value })}
            />
          </div>
        ))}
      </div>
    </Card>
  )
}
