import { useState } from 'react'
import { useAuth } from '@/auth/AuthContext'
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  FilterBar,
  FilterItem,
  FilterSearch,
  Input,
  PageHeader,
  Pagination,
  Select,
} from '@/components'
import { tableStyles } from '@/components/DataTable'
import { PlusIcon, TrashIcon } from '@/icons'
import { formatDate, formatINR, formatNumber } from '@/lib/format'
import { useDebounced, useUrlFilters } from '@/lib/hooks'
import { useDeleteDiscount, useDiscounts } from '../api'
import DiscountForm from '../components/DiscountForm'

const DEFAULTS = { q: '', isActive: '', page: 1, limit: 20 }

export default function DiscountList() {
  const [filters, setFilters] = useUrlFilters(DEFAULTS)
  const debounced = useDebounced(filters.q, 300)
  const query = useDiscounts({ ...filters, q: debounced })
  const rows = query.data?.rows || []
  const meta = query.data?.meta || {}
  const remove = useDeleteDiscount()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('discounts.write')

  const [editing, setEditing] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)

  const columns = [
    {
      key: 'code',
      header: 'Code',
      render: (discount) => (
        <span className={tableStyles.cellStack}>
          <strong>{discount.code}</strong>
          <span className={tableStyles.cellSub}>
            {discount.appliesTo?.type === 'all' ? 'Entire catalogue' : `Limited to ${discount.appliesTo?.type}`}
          </span>
        </span>
      ),
    },
    {
      key: 'value',
      header: 'Value',
      width: 150,
      render: (discount) =>
        discount.type === 'percentage'
          ? `${discount.value}% off`
          : discount.type === 'fixed'
            ? `${formatINR(discount.value)} off`
            : 'Free shipping',
    },
    {
      key: 'minSubtotal',
      header: 'Min. subtotal',
      align: 'numeric',
      width: 130,
      render: (discount) => (discount.minSubtotal ? formatINR(discount.minSubtotal) : '—'),
    },
    {
      key: 'usage',
      header: 'Used',
      align: 'numeric',
      width: 110,
      render: (discount) =>
        `${formatNumber(discount.usageCount ?? 0)}${discount.usageLimit ? ` / ${formatNumber(discount.usageLimit)}` : ''}`,
    },
    {
      key: 'window',
      header: 'Window',
      width: 200,
      render: (discount) =>
        `${discount.startsAt ? formatDate(discount.startsAt) : 'Always'} → ${
          discount.endsAt ? formatDate(discount.endsAt) : 'No end'
        }`,
    },
    {
      key: 'isActive',
      header: 'Status',
      width: 100,
      render: (discount) =>
        discount.isActive ? <Badge tone="success">Active</Badge> : <Badge>Inactive</Badge>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      width: 60,
      render: (discount) =>
        canWrite ? (
          <Button
            size="sm"
            iconOnly
            variant="ghost"
            aria-label={`Delete ${discount.code}`}
            onClick={(event) => {
              event.stopPropagation()
              setPendingDelete(discount)
            }}
          >
            <TrashIcon size={14} />
          </Button>
        ) : null,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Discounts"
        description="Promo codes applied at checkout."
        actions={
          canWrite ? (
            <Button
              variant="primary"
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              <PlusIcon size={15} />
              New discount
            </Button>
          ) : null
        }
      />

      <FilterBar>
        <FilterSearch>
          <Input
            label="Search"
            placeholder="Code"
            value={filters.q}
            onChange={(event) => setFilters({ q: event.target.value })}
          />
        </FilterSearch>
        <FilterItem>
          <Select
            label="Status"
            placeholder="All"
            options={[
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Inactive' },
            ]}
            value={filters.isActive}
            onChange={(event) => setFilters({ isActive: event.target.value })}
          />
        </FilterItem>
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        loading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        onRowClick={
          canWrite
            ? (discount) => {
                setEditing(discount)
                setFormOpen(true)
              }
            : undefined
        }
        emptyTitle="No discounts yet"
        emptyDescription="Create a promo code to run a campaign."
        caption="Discounts"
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

      <DiscountForm open={formOpen} discount={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={!!pendingDelete}
        title={`Delete ${pendingDelete?.code}?`}
        description="Customers using this code at checkout will get an error."
        confirmLabel="Delete discount"
        loading={remove.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id)
          setPendingDelete(null)
        }}
      />
    </>
  )
}
