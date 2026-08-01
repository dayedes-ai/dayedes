import { useNavigate } from 'react-router-dom'
import { Badge, Button, DataTable, PageHeader } from '@/components'
import { tableStyles } from '@/components/DataTable'
import { CONTENT_PAGE_KEYS } from '@/lib/constants'
import { formatDateTime, formatNumber, titleCase } from '@/lib/format'
import { usePages } from '../api'

export default function PageList() {
  const navigate = useNavigate()
  const { data = [], isPending, error, refetch } = usePages()

  // Show every contract key even if the server has not created the doc yet.
  const rows = CONTENT_PAGE_KEYS.map((key) => {
    const existing = data.find((page) => page.key === key)
    return existing || { key, title: titleCase(key), sections: [], published: false, updatedAt: null }
  }).concat(data.filter((page) => !CONTENT_PAGE_KEYS.includes(page.key)))

  const columns = [
    {
      key: 'title',
      header: 'Page',
      render: (page) => (
        <span className={tableStyles.cellStack}>
          <strong>{page.title || titleCase(page.key)}</strong>
          <span className={tableStyles.cellSub}>/{page.key}</span>
        </span>
      ),
    },
    {
      key: 'sections',
      header: 'Sections',
      align: 'numeric',
      width: 110,
      render: (page) => formatNumber(page.sections?.length ?? 0),
    },
    {
      key: 'published',
      header: 'Status',
      width: 120,
      render: (page) =>
        page.published ? <Badge tone="success">Published</Badge> : <Badge>Draft</Badge>,
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      width: 190,
      render: (page) => (page.updatedAt ? formatDateTime(page.updatedAt) : '—'),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      width: 90,
      render: (page) => (
        <Button size="sm" onClick={() => navigate(`/content/${page.key}`)}>
          Edit
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Content"
        title="Pages"
        description="Section-based pages rendered by the storefront."
      />
      <DataTable
        columns={columns}
        rows={rows}
        getRowId={(page) => page.key}
        loading={isPending}
        error={error}
        onRetry={refetch}
        onRowClick={(page) => navigate(`/content/${page.key}`)}
        emptyTitle="No pages"
        caption="Content pages"
      />
    </>
  )
}
