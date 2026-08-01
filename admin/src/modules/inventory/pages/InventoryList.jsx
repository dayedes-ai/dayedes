import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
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
  Select,
  Textarea,
} from '@/components'
import { tableStyles } from '@/components/DataTable'
import { BoxIcon } from '@/icons'
import { assetUrl, downloadFile } from '@/lib/api'
import { formatNumber } from '@/lib/format'
import { useDebounced, useUrlFilters } from '@/lib/hooks'
import { useAdjustInventory, useInventory, useUpdateInventory } from '../api'

const DEFAULTS = { q: '', status: '', lowStock: '', page: 1, limit: 50 }

export default function InventoryList() {
  const [filters, setFilters] = useUrlFilters(DEFAULTS)
  const debounced = useDebounced(filters.q, 300)
  const params = { ...filters, q: debounced }
  const query = useInventory(params)
  const update = useUpdateInventory(params)
  const adjust = useAdjustInventory()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('inventory.write')
  const [adjustRow, setAdjustRow] = useState(null)
  const [delta, setDelta] = useState('')
  const [reason, setReason] = useState('')

  const rows = query.data?.rows || []
  const meta = query.data?.meta || {}

  const columns = [
    {
      key: 'productTitle',
      header: 'Product',
      render: (row) => (
        <span className={tableStyles.cellMain}>
          {row.thumbnail ? (
            <img src={assetUrl(row.thumbnail)} alt="" className={tableStyles.thumb} />
          ) : (
            <span className={tableStyles.thumb} />
          )}
          <span className={tableStyles.cellStack}>
            <Link to={`/products/${row.productId}`}>{row.productTitle}</Link>
            <span className={tableStyles.cellSub}>{row.variantTitle}</span>
          </span>
        </span>
      ),
    },
    { key: 'sku', header: 'SKU', width: 180 },
    {
      key: 'inventoryQuantity',
      header: 'On hand',
      align: 'numeric',
      width: 110,
      render: (row) =>
        canWrite ? (
          <input
            type="number"
            min="0"
            defaultValue={row.inventoryQuantity ?? 0}
            aria-label={`On-hand quantity for ${row.sku}`}
            style={{
              width: 74,
              height: 28,
              textAlign: 'right',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--color-surface)',
            }}
            onClick={(event) => event.stopPropagation()}
            onBlur={(event) => {
              const value = Number(event.target.value)
              if (value === row.inventoryQuantity) return
              update.mutate({ variantId: row.variantId, inventoryQuantity: value })
            }}
          />
        ) : (
          formatNumber(row.inventoryQuantity)
        ),
    },
    { key: 'reserved', header: 'Reserved', align: 'numeric', width: 90, render: (row) => formatNumber(row.reserved ?? 0) },
    { key: 'incoming', header: 'Incoming', align: 'numeric', width: 90, render: (row) => formatNumber(row.incoming ?? 0) },
    {
      key: 'lowStockThreshold',
      header: 'Low at',
      align: 'numeric',
      width: 90,
      render: (row) => formatNumber(row.lowStockThreshold ?? 0),
    },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      render: (row) => {
        const qty = row.inventoryQuantity ?? 0
        const threshold = row.lowStockThreshold ?? 0
        if (qty <= 0) return <Badge tone="danger">Out of stock</Badge>
        if (qty <= threshold) return <Badge tone="warning">Low stock</Badge>
        return <Badge tone="success">In stock</Badge>
      },
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      width: 90,
      render: (row) =>
        canWrite ? (
          <Button
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              setAdjustRow(row)
              setDelta('')
              setReason('')
            }}
          >
            Adjust
          </Button>
        ) : null,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="Inventory"
        description="Variant-level stock. Edit a quantity inline, or log an adjustment with a reason."
        actions={
          <Button
            onClick={() =>
              downloadFile('/admin/export', {
                params: { type: 'inventory', format: 'csv' },
                filename: 'inventory.csv',
              })
            }
          >
            Export CSV
          </Button>
        }
      />

      <FilterBar>
        <FilterSearch>
          <Input
            label="Search"
            placeholder="SKU or product"
            value={filters.q}
            onChange={(event) => setFilters({ q: event.target.value })}
          />
        </FilterSearch>
        <FilterItem>
          <Select
            label="Stock level"
            placeholder="All levels"
            options={[
              { value: 'true', label: 'Low stock only' },
              { value: 'out', label: 'Out of stock' },
            ]}
            value={filters.lowStock}
            onChange={(event) => setFilters({ lowStock: event.target.value })}
          />
        </FilterItem>
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        getRowId={(row) => row.variantId}
        loading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        emptyTitle="No stock records"
        emptyDescription="Create products with variants to track inventory."
        caption="Inventory"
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
        open={!!adjustRow}
        onClose={() => setAdjustRow(null)}
        title="Adjust stock"
        description={adjustRow ? `${adjustRow.productTitle} · ${adjustRow.sku}` : ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAdjustRow(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={adjust.isPending}
              disabled={!delta || !reason.trim()}
              onClick={async () => {
                await adjust.mutateAsync([
                  { variantId: adjustRow.variantId, delta: Number(delta), reason: reason.trim() },
                ])
                setAdjustRow(null)
              }}
            >
              Apply adjustment
            </Button>
          </>
        }
      >
        <Input
          label="Change"
          type="number"
          hint="Use a negative number to remove stock"
          value={delta}
          onChange={(event) => setDelta(event.target.value)}
          data-autofocus
        />
        <div style={{ height: 'var(--space-4)' }} />
        <Textarea
          label="Reason"
          required
          rows={3}
          placeholder="Stock count correction, damage, return to supplier…"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {adjustRow ? (
          <p style={{ marginTop: 'var(--space-3)', fontSize: 'var(--fs-sm)' }}>
            <BoxIcon size={14} /> New quantity:{' '}
            <strong>{formatNumber((adjustRow.inventoryQuantity || 0) + Number(delta || 0))}</strong>
          </p>
        ) : null}
      </Modal>
    </>
  )
}
