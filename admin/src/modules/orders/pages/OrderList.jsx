import { useNavigate } from 'react-router-dom'
import {
  Button,
  DataTable,
  FilterBar,
  FilterItem,
  FilterSearch,
  Input,
  MoneyInput,
  PageHeader,
  Pagination,
  Select,
  StatusPill,
} from '@/components'
import { tableStyles } from '@/components/DataTable'
import { downloadFile } from '@/lib/api'
import { FULFILLMENT_STATUSES, ORDER_STATUSES, PAYMENT_STATUSES } from '@/lib/constants'
import { formatDateTime, formatINR, formatNumber } from '@/lib/format'
import { useDebounced, useUrlFilters } from '@/lib/hooks'
import { useOrders } from '../api'
import styles from '../orders.module.css'

const DEFAULTS = {
  q: '',
  status: '',
  paymentStatus: '',
  fulfillmentStatus: '',
  from: '',
  to: '',
  minTotal: '',
  maxTotal: '',
  page: 1,
  limit: 20,
}

export default function OrderList() {
  const [filters, setFilters] = useUrlFilters(DEFAULTS)
  const debounced = useDebounced(filters.q, 300)
  const navigate = useNavigate()
  const query = useOrders({ ...filters, q: debounced })
  const rows = query.data?.rows || []
  const meta = query.data?.meta || {}

  const columns = [
    {
      key: 'orderNumber',
      header: 'Order',
      width: 130,
      render: (order) => (
        <span className={tableStyles.cellStack}>
          <strong>{order.orderNumber}</strong>
          <span className={tableStyles.cellSub}>{formatNumber(order.items?.length || 0)} items</span>
        </span>
      ),
    },
    {
      key: 'placedAt',
      header: 'Placed',
      width: 170,
      render: (order) => formatDateTime(order.placedAt || order.createdAt),
    },
    { key: 'email', header: 'Customer' },
    {
      key: 'status',
      header: 'Status',
      width: 110,
      render: (order) => <StatusPill status={order.status} />,
    },
    {
      key: 'paymentStatus',
      header: 'Payment',
      width: 130,
      render: (order) => <StatusPill status={order.paymentStatus} />,
    },
    {
      key: 'fulfillmentStatus',
      header: 'Fulfilment',
      width: 140,
      render: (order) => <StatusPill status={order.fulfillmentStatus} />,
    },
    {
      key: 'total',
      header: 'Total',
      align: 'numeric',
      width: 120,
      render: (order) => formatINR(order.total),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Orders"
        description="Filter by status, payment, fulfilment, date and value."
        actions={
          <Button
            onClick={() =>
              downloadFile('/admin/export', {
                params: { type: 'orders', format: 'csv', ...filters },
                filename: 'orders.csv',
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
            placeholder="Order number, email or name"
            value={filters.q}
            onChange={(event) => setFilters({ q: event.target.value })}
          />
        </FilterSearch>
        <FilterItem>
          <Select
            label="Status"
            placeholder="Any status"
            options={ORDER_STATUSES}
            value={filters.status}
            onChange={(event) => setFilters({ status: event.target.value })}
          />
        </FilterItem>
        <FilterItem>
          <Select
            label="Payment"
            placeholder="Any payment"
            options={PAYMENT_STATUSES}
            value={filters.paymentStatus}
            onChange={(event) => setFilters({ paymentStatus: event.target.value })}
          />
        </FilterItem>
        <FilterItem>
          <Select
            label="Fulfilment"
            placeholder="Any fulfilment"
            options={FULFILLMENT_STATUSES}
            value={filters.fulfillmentStatus}
            onChange={(event) => setFilters({ fulfillmentStatus: event.target.value })}
          />
        </FilterItem>
        <FilterItem>
          <Input
            label="From"
            type="date"
            value={filters.from}
            onChange={(event) => setFilters({ from: event.target.value })}
          />
        </FilterItem>
        <FilterItem>
          <Input
            label="To"
            type="date"
            value={filters.to}
            onChange={(event) => setFilters({ to: event.target.value })}
          />
        </FilterItem>
        <FilterItem>
          <div className={styles.rangeInputs}>
            <MoneyInput
              label="Min total"
              value={filters.minTotal === '' ? null : Number(filters.minTotal)}
              onChange={(paise) => setFilters({ minTotal: paise ?? '' })}
            />
            <MoneyInput
              label="Max total"
              value={filters.maxTotal === '' ? null : Number(filters.maxTotal)}
              onChange={(paise) => setFilters({ maxTotal: paise ?? '' })}
            />
          </div>
        </FilterItem>
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        loading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        onRowClick={(order) => navigate(`/orders/${order.id}`)}
        emptyTitle="No orders match these filters"
        emptyDescription="Try widening the date range or clearing the status filters."
        caption="Orders"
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
    </>
  )
}
