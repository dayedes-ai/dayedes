import { format, startOfDay, subDays, subMonths } from 'date-fns'
import { DATE_PRESETS } from '@/lib/constants'
import styles from './form.module.css'

export function presetRange(id) {
  const to = new Date()
  const from =
    id === '12m' ? subMonths(to, 12) : subDays(to, (DATE_PRESETS.find((p) => p.id === id)?.days ?? 30) - 1)
  return { from: format(startOfDay(from), 'yyyy-MM-dd'), to: format(to, 'yyyy-MM-dd') }
}

export default function DateRangePicker({ from, to, preset, onChange, presets = DATE_PRESETS }) {
  return (
    <div className={styles.dateRange}>
      <div className={styles.presets} role="group" aria-label="Date range presets">
        {presets.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`${styles.preset} ${preset === item.id ? styles.presetActive : ''}`}
            aria-pressed={preset === item.id}
            onClick={() => onChange({ ...presetRange(item.id), preset: item.id })}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="range-from">
          From
        </label>
        <input
          id="range-from"
          type="date"
          className={`${styles.control} ${styles.dateInput}`}
          value={from || ''}
          max={to || undefined}
          onChange={(event) => onChange({ from: event.target.value, to, preset: '' })}
        />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="range-to">
          To
        </label>
        <input
          id="range-to"
          type="date"
          className={`${styles.control} ${styles.dateInput}`}
          value={to || ''}
          min={from || undefined}
          onChange={(event) => onChange({ from, to: event.target.value, preset: '' })}
        />
      </div>
    </div>
  )
}
