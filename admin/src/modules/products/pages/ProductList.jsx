import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  FilterBar,
  FilterItem,
  FilterSearch,
  Input,
  PageHeader,
  Pagination,
  Select,
  StatusPill,
  Toolbar,
  ToolbarSpacer,
} from '@/components'
import { CopyIcon, PlusIcon, TagIcon } from '@/icons'
import { assetUrl, downloadFile } from '@/lib/api'
import { PRODUCT_STATUSES } from '@/lib/constants'
import { formatDate, formatINR, formatNumber } from '@/lib/format'
import { useDebounced, useSelection, useUrlFilters } from '@/lib/hooks'
import { tableStyles } from '@/components/DataTable'
import { useBulkProducts, useCategories, useDuplicateProduct, useProducts } from '../api'

const DEFAULTS = { q: '', status: '', category: '', lowStock: '', sort: 'newest', page: 1, limit: 20 }

export default function ProductList() {
  const [filters, setFilters] = useUrlFilters(DEFAULTS)
  const debouncedQuery = useDebounced(filters.q, 300)
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('products.write')

  const query = useProducts({ ...filters, q: debouncedQuery })
  const rows = useMemo(() => query.data?.rows || [], [query.data])
  const meta = query.data?.meta || {}
  const { data: categories = [] } = useCategories()

  const ids = useMemo(() => rows.map((row) => row.id), [rows])
  const { selected, toggle, toggleAll, clear } = useSelection(ids)

  const bulk = useBulkProducts()
  const duplicate = useDuplicateProduct()
  const [confirm, setConfirm] = useState(null)

  const categoryOptions = useMemo(
    () => flattenCategories(categories).map((c) => ({ value: c.id, label: c.label })),
    [categories],
  )

  const columns = [
    {
      key: 'title',
      header: 'Product',
      render: (product) => (
        <span className={tableStyles.cellMain}>
          {product.thumbnail ? (
            <img src={assetUrl(product.thumbnail)} alt="" className={tableStyles.thumb} />
          ) : (
            <span className={tableStyles.thumb} />
          )}
          <span className={tableStyles.cellStack}>
            <Link to={`/products/${product.id}`}>{product.title}</Link>
            <span className={tableStyles.cellSub}>{product.slug}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      width: 110,
      render: (product) => <StatusPill status={product.status} />,
    },
    {
      key: 'category',
      header: 'Category',
      width: 150,
      render: (product) => product.category?.name || '—',
    },
    {
      key: 'price',
      header: 'Price',
      align: 'numeric',
      width: 130,
      render: (product) => {
        const range = product.priceRange
        if (!range) return '—'
        return range.min === range.max
          ? formatINR(range.min)
          : `${formatINR(range.min)} – ${formatINR(range.max)}`
      },
    },
    {
      key: 'inventory',
      header: 'Stock',
      align: 'numeric',
      width: 90,
      render: (product) => {
        const total =
          product.inventoryQuantity ??
          (product.variants || []).reduce((sum, v) => sum + (v.inventoryQuantity || 0), 0)
        return (
          <span className={total <= 0 ? tableStyles.muted : undefined}>{formatNumber(total)}</span>
        )
      },
    },
    {
      key: 'variants',
      header: 'Variants',
      align: 'numeric',
      width: 90,
      render: (product) => formatNumber(product.variants?.length ?? product.variantCount ?? 0),
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      width: 120,
      render: (product) => formatDate(product.updatedAt),
    },
    {
      key: 'actions',
      header: '',
      width: 44,
      align: 'right',
      render: (product) =>
        canWrite ? (
          <Button
            size="sm"
            iconOnly
            variant="ghost"
            aria-label={`Duplicate ${product.title}`}
            onClick={(event) => {
              event.stopPropagation()
              duplicate.mutate(product.id)
            }}
          >
            <CopyIcon size={14} />
          </Button>
        ) : null,
    },
  ]

  function runBulk(action) {
    setConfirm({
      action,
      title: `${labelFor(action)} ${selected.length} product(s)?`,
      description:
        action === 'delete'
          ? 'Deleted products are removed permanently and disappear from the storefront.'
          : 'This updates every selected product.',
    })
  }

  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="Products"
        description="Search, filter and bulk-edit the catalogue."
        actions={
          <>
            <Button onClick={() => downloadFile('/admin/export', { params: { type: 'products', format: 'csv' }, filename: 'products.csv' })}>
              Export CSV
            </Button>
            {canWrite ? (
              <Button variant="primary" onClick={() => navigate('/products/new')}>
                <PlusIcon size={15} />
                New product
              </Button>
            ) : null}
          </>
        }
      />

      <FilterBar>
        <FilterSearch>
          <Input
            label="Search"
            placeholder="Title, SKU or handle"
            value={filters.q}
            onChange={(event) => setFilters({ q: event.target.value })}
          />
        </FilterSearch>
        <FilterItem>
          <Select
            label="Status"
            placeholder="All statuses"
            options={PRODUCT_STATUSES}
            value={filters.status}
            onChange={(event) => setFilters({ status: event.target.value })}
          />
        </FilterItem>
        <FilterItem>
          <Select
            label="Category"
            placeholder="All categories"
            options={categoryOptions}
            value={filters.category}
            onChange={(event) => setFilters({ category: event.target.value })}
          />
        </FilterItem>
        <FilterItem>
          <Select
            label="Stock"
            placeholder="Any stock level"
            options={[{ value: 'true', label: 'Low stock only' }]}
            value={filters.lowStock}
            onChange={(event) => setFilters({ lowStock: event.target.value })}
          />
        </FilterItem>
        <FilterItem>
          <Select
            label="Sort"
            options={[
              { value: 'newest', label: 'Newest' },
              { value: 'name_asc', label: 'Name A–Z' },
              { value: 'price_asc', label: 'Price low → high' },
              { value: 'price_desc', label: 'Price high → low' },
            ]}
            value={filters.sort}
            onChange={(event) => setFilters({ sort: event.target.value })}
          />
        </FilterItem>
      </FilterBar>

      {selected.length && canWrite ? (
        <Toolbar selectedCount={selected.length}>
          <Button size="sm" onClick={() => runBulk('publish')}>
            Publish
          </Button>
          <Button size="sm" onClick={() => runBulk('unpublish')}>
            Unpublish
          </Button>
          <Button size="sm" onClick={() => runBulk('archive')}>
            Archive
          </Button>
          <Button size="sm" variant="danger-ghost" onClick={() => runBulk('delete')}>
            Delete
          </Button>
          <ToolbarSpacer />
          <Button size="sm" variant="ghost" onClick={clear}>
            Clear selection
          </Button>
        </Toolbar>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        selectable={canWrite}
        selectedIds={selected}
        onToggleRow={toggle}
        onToggleAll={toggleAll}
        onRowClick={(product) => navigate(`/products/${product.id}`)}
        caption="Products"
        empty={
          <EmptyState
            icon={<TagIcon size={20} />}
            title="No products match these filters"
            description="Adjust the filters, or create your first product."
            action={
              canWrite ? (
                <Button variant="primary" size="sm" onClick={() => navigate('/products/new')}>
                  New product
                </Button>
              ) : null
            }
          />
        }
        footer={
          <Pagination
            page={meta.page || filters.page}
            limit={meta.limit || filters.limit}
            total={meta.total || rows.length}
            pages={meta.pages}
            onPageChange={(page) => setFilters({ page }, { resetPage: false })}
            onLimitChange={(limit) => setFilters({ limit })}
            disabled={query.isFetching}
          />
        }
      />

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        description={confirm?.description}
        confirmLabel={confirm ? labelFor(confirm.action) : 'Confirm'}
        tone={confirm?.action === 'delete' ? 'danger' : 'primary'}
        loading={bulk.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await bulk.mutateAsync({ action: confirm.action, ids: selected })
          setConfirm(null)
          clear()
        }}
      />
    </>
  )
}

function labelFor(action) {
  return { publish: 'Publish', unpublish: 'Unpublish', archive: 'Archive', delete: 'Delete' }[action] || 'Apply'
}

function flattenCategories(nodes, depth = 0, out = []) {
  for (const node of nodes || []) {
    out.push({ id: node.id, label: `${'— '.repeat(depth)}${node.name}` })
    if (node.children?.length) flattenCategories(node.children, depth + 1, out)
  }
  return out
}
