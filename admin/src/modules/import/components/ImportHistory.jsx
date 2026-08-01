import { Card, DataTable, StatusPill } from '@/components'
import { formatDateTime, formatNumber } from '@/lib/format'
import { useImportJobs } from '../api'

export default function ImportHistory() {
  const { data = [], isPending, error, refetch } = useImportJobs()

  const columns = [
    { key: 'filename', header: 'File' },
    { key: 'type', header: 'Type', width: 110 },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      render: (job) => <StatusPill status={job.status} />,
    },
    {
      key: 'totals',
      header: 'Result',
      render: (job) =>
        job.totals
          ? `${formatNumber(job.totals.created ?? 0)} created · ${formatNumber(
              job.totals.updated ?? 0,
            )} updated · ${formatNumber(job.totals.failed ?? 0)} failed`
          : '—',
    },
    {
      key: 'createdBy',
      header: 'By',
      width: 160,
      render: (job) => job.createdBy?.name || job.createdBy || '—',
    },
    {
      key: 'createdAt',
      header: 'When',
      width: 180,
      render: (job) => formatDateTime(job.createdAt),
    },
  ]

  return (
    <Card title="Import history" flush>
      <DataTable
        columns={columns}
        rows={data}
        loading={isPending}
        error={error}
        onRetry={refetch}
        emptyTitle="No imports yet"
        emptyDescription="Completed imports appear here with their totals."
        skeletonRows={4}
        caption="Import history"
      />
    </Card>
  )
}
