import { useState } from 'react'
import {
  Badge,
  Button,
  DataTable,
  FilterBar,
  FilterItem,
  FilterSearch,
  Input,
  Modal,
  PageHeader,
  Pagination,
} from '@/components'
import { tableStyles } from '@/components/DataTable'
import { formatDateTime, titleCase, truncate } from '@/lib/format'
import { useDebounced, useUrlFilters } from '@/lib/hooks'
import { useActivity } from '../api'

const DEFAULTS = { action: '', entity: '', actorId: '', page: 1, limit: 50 }

export default function ActivityLog() {
  const [filters, setFilters] = useUrlFilters(DEFAULTS)
  const debouncedAction = useDebounced(filters.action, 300)
  const query = useActivity({ ...filters, action: debouncedAction })
  const [detail, setDetail] = useState(null)

  const rows = query.data?.rows || []
  const meta = query.data?.meta || {}

  const columns = [
    {
      key: 'at',
      header: 'When',
      width: 190,
      render: (entry) => formatDateTime(entry.at || entry.createdAt),
    },
    {
      key: 'actor',
      header: 'Actor',
      width: 200,
      render: (entry) => entry.actor?.name || entry.actor?.id || 'System',
    },
    {
      key: 'action',
      header: 'Action',
      width: 180,
      render: (entry) => <Badge tone="info">{titleCase(entry.action)}</Badge>,
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (entry) => (
        <span className={tableStyles.cellStack}>
          <span>{titleCase(entry.entity || '')}</span>
          <span className={tableStyles.cellSub}>{entry.entityId}</span>
        </span>
      ),
    },
    {
      key: 'changes',
      header: 'Changes',
      render: (entry) =>
        entry.changes ? (
          <Button size="sm" variant="ghost" onClick={() => setDetail(entry)}>
            {truncate(JSON.stringify(entry.changes), 40)}
          </Button>
        ) : (
          '—'
        ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="System"
        title="Activity log"
        description="Audit feed of every staff action recorded by the API."
      />

      <FilterBar>
        <FilterSearch>
          <Input
            label="Action"
            placeholder="product.update"
            value={filters.action}
            onChange={(event) => setFilters({ action: event.target.value })}
          />
        </FilterSearch>
        <FilterItem>
          <Input
            label="Entity"
            placeholder="product"
            value={filters.entity}
            onChange={(event) => setFilters({ entity: event.target.value })}
          />
        </FilterItem>
        <FilterItem>
          <Input
            label="Actor ID"
            value={filters.actorId}
            onChange={(event) => setFilters({ actorId: event.target.value })}
          />
        </FilterItem>
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        loading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        emptyTitle="No activity recorded"
        caption="Activity log"
        footer={
          <Pagination
            page={meta.page || filters.page}
            limit={meta.limit || filters.limit}
            total={meta.total || rows.length}
            pages={meta.pages}
            onPageChange={(page) => setFilters({ page }, { resetPage: false })}
            onLimitChange={(limit) => setFilters({ limit })}
          />
        }
      />

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title="Change detail"
        description={detail ? `${detail.action} · ${detail.entity} ${detail.entityId}` : ''}
        size="lg"
      >
        <pre
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 'var(--fs-xs)',
            background: 'var(--color-surface-alt)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-sm)',
            padding: 'var(--space-3)',
            overflow: 'auto',
            maxHeight: 400,
          }}
        >
          {detail ? JSON.stringify(detail.changes, null, 2) : ''}
        </pre>
      </Modal>
    </>
  )
}
