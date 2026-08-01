import { formatDateTime, titleCase } from '@/lib/format'
import styles from '../orders.module.css'

export default function StatusTimeline({ timeline = [] }) {
  if (!timeline.length) return <p style={{ fontSize: 'var(--fs-sm)' }}>No activity recorded yet.</p>
  return (
    <ol className={styles.timeline}>
      {[...timeline]
        .sort((a, b) => new Date(b.at) - new Date(a.at))
        .map((entry, index) => (
          <li className={styles.timelineItem} key={`${entry.at}-${index}`}>
            <span className={styles.timelineDot} aria-hidden="true" />
            <div className={styles.timelineMessage}>
              {entry.message || titleCase(entry.type || 'update')}
            </div>
            <div className={styles.timelineMeta}>
              {formatDateTime(entry.at)}
              {entry.by ? ` · ${entry.by}` : ''}
            </div>
          </li>
        ))}
    </ol>
  )
}
