import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components'
import { ChartIcon } from '@/icons'
import { useReportDefinitions } from '../api'
import styles from '../reports.module.css'

export default function ReportList() {
  const { data = [], isPending, error, refetch } = useReportDefinitions()

  if (error) return <ErrorState error={error} onRetry={refetch} />

  return (
    <>
      <PageHeader
        eyebrow="Insights"
        title="Reports"
        description="Every report the API exposes. New server-side reports appear here automatically."
      />
      {isPending ? (
        <div className={styles.grid}>
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} height={120} />
          ))}
        </div>
      ) : data.length ? (
        <div className={styles.grid}>
          {data.map((definition) => (
            <Link
              className={styles.reportCard}
              to={`/reports/${definition.key}`}
              key={definition.key}
            >
              <span className={styles.reportMeta}>
                {definition.columns?.length ?? 0} columns
                {definition.groupBy ? ' · groupable' : ''}
              </span>
              <span className={styles.reportTitle}>{definition.label}</span>
              <p className={styles.reportDesc}>{definition.description}</p>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState icon={<ChartIcon size={20} />} title="No reports available" />
      )}
    </>
  )
}
