import { useMemo, useState } from 'react'
import {
  Badge,
  Button,
  DataTable,
  Drawer,
  FilterBar,
  FilterItem,
  FilterSearch,
  Input,
  PageHeader,
  Pagination,
  Select,
  StatusPill,
  Textarea,
} from '@/components'
import { tableStyles } from '@/components/DataTable'
import { formatDateTime, truncate } from '@/lib/format'
import { useDebounced, useUrlFilters } from '@/lib/hooks'
import { useMessages, useUpdateMessage } from '../api'
import styles from '../content.module.css'

const DEFAULTS = { q: '', status: '', page: 1, limit: 20 }

export default function MessageInbox() {
  const [filters, setFilters] = useUrlFilters(DEFAULTS)
  const debounced = useDebounced(filters.q, 300)
  const params = useMemo(() => ({ ...filters, q: debounced }), [filters, debounced])
  const query = useMessages(params)
  const update = useUpdateMessage(params)
  const [active, setActive] = useState(null)
  const [note, setNote] = useState('')

  const rows = query.data?.rows || []
  const meta = query.data?.meta || {}

  const columns = [
    {
      key: 'name',
      header: 'From',
      render: (message) => (
        <span className={tableStyles.cellStack}>
          <strong>{message.name}</strong>
          <span className={tableStyles.cellSub}>{message.email}</span>
        </span>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      render: (message) => (
        <span className={tableStyles.cellStack}>
          <span>{message.subject || '—'}</span>
          <span className={tableStyles.cellSub}>{truncate(message.message, 70)}</span>
        </span>
      ),
    },
    {
      key: 'orderNumber',
      header: 'Order',
      width: 130,
      render: (message) => message.orderNumber || '—',
    },
    {
      key: 'status',
      header: 'Status',
      width: 110,
      render: (message) => <StatusPill status={message.status} />,
    },
    {
      key: 'createdAt',
      header: 'Received',
      width: 180,
      render: (message) => formatDateTime(message.createdAt),
    },
  ]

  function open(message) {
    setActive(message)
    setNote(message.internalNote || '')
    if (message.status === 'new') update.mutate({ id: message.id, status: 'read' })
  }

  return (
    <>
      <PageHeader
        eyebrow="Content"
        title="Messages"
        description="Contact-form submissions from the storefront."
        actions={
          <Badge tone="warning">
            {rows.filter((message) => message.status === 'new').length} new on this page
          </Badge>
        }
      />

      <FilterBar>
        <FilterSearch>
          <Input
            label="Search"
            placeholder="Name, email or subject"
            value={filters.q}
            onChange={(event) => setFilters({ q: event.target.value })}
          />
        </FilterSearch>
        <FilterItem>
          <Select
            label="Status"
            placeholder="All"
            options={['new', 'read', 'resolved']}
            value={filters.status}
            onChange={(event) => setFilters({ status: event.target.value })}
          />
        </FilterItem>
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        loading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        onRowClick={open}
        emptyTitle="Inbox is empty"
        caption="Contact messages"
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

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.subject || 'Message'}
        description={active ? `${active.name} · ${active.email}` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setActive(null)}>
              Close
            </Button>
            <Button
              variant="primary"
              loading={update.isPending}
              onClick={async () => {
                await update.mutateAsync({ id: active.id, status: 'resolved', internalNote: note })
                setActive(null)
              }}
            >
              Mark resolved
            </Button>
          </>
        }
      >
        {active ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div className={styles.faqMeta}>
              Received {formatDateTime(active.createdAt)}
              {active.orderNumber ? ` · Order ${active.orderNumber}` : ''}
            </div>
            <p className={styles.messageBody}>{active.message}</p>
            <Textarea
              label="Internal note"
              rows={4}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            <Button
              variant="secondary"
              onClick={() => update.mutate({ id: active.id, status: 'read', internalNote: note })}
            >
              Save note
            </Button>
          </div>
        ) : null}
      </Drawer>
    </>
  )
}
