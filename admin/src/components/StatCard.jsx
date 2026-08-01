import { formatPercent } from '@/lib/format'
import Skeleton from './Skeleton'
import styles from './surface.module.css'

export default function StatCard({ label, value, delta, hint, loading = false, invertDelta = false }) {
  const hasDelta = Number.isFinite(Number(delta))
  const positive = invertDelta ? Number(delta) < 0 : Number(delta) > 0

  return (
    <div className={styles.card}>
      <div className={styles.stat}>
        <span className={styles.statLabel}>{label}</span>
        {loading ? (
          <Skeleton height={30} width="60%" />
        ) : (
          <span className={styles.statValue}>{value}</span>
        )}
        <span className={styles.statFooter}>
          {hasDelta && !loading ? (
            <span className={positive ? styles.deltaUp : styles.deltaDown}>{formatPercent(delta)}</span>
          ) : null}
          {hint ? <span>{hint}</span> : null}
        </span>
      </div>
    </div>
  )
}
