import { useNavigate } from 'react-router-dom'
import {
  Button,
  DataTable,
  FilterBar,
  FilterItem,
  FilterSearch,
  Input,
  PageHeader,
  Pagination,
  Select,
  StatusPill,
} from '@/components'
import { tableStyles } from '@/components/DataTable'
import { downloadFile } from '@/lib/api'
import { CUSTOMER_STATUSES } from '@/lib/constants'
import { formatDate, formatINR, fullName } from '@/lib/format'
import { useDebounced, useUrlFilters } from '@/lib/hooks'
import { useCustomers } from '../api'

const DEFAULTS = { q: '', status: '', page: 1, limit: 20 }

export default function CustomerList() {
  const [filters, setFilters] = useUrlFilters(DEFAULTS)
  const debounced = useDebounced(filters.q, 300)
  const navigate = useNavigate()
  const query = useCustomers({ ...filters, q: debounced })
  const rows = query.data?.rows || []
  const meta = query.data?.meta || {}

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      render: (customer) => (
        <span className={tableStyles.cellStack}>
          <strong>{fullName(customer)}</strong>
          <span className={tableStyles.cellSub}>{customer.email}</span>
        </span>
      ),
    },
    { key: 'company', header: 'Company', width: 180, render: (c) => c.company || '—' },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      render: (customer) => <StatusPill status={customer.status} />,
    },
    {
      key: 'ordersCount',
      header: 'Orders',
      align: 'numeric',
      width: 90,
      render: (customer) => customer.ordersCount ?? 0,
    },
    {
      key: 'lifetimeValue',
      header: 'LTV',
      align: 'numeric',
      width: 130,
      render: (customer) => formatINR(customer.lifetimeValue ?? 0),
    },
    {
      key: 'createdAt',
      header: 'Joined',
      width: 120,
      render: (customer) => formatDate(customer.createdAt),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Customers"
        title="Customers"
        description="Every registered account and its approval status."
        actions={
          <Button
            onClick={() =>
              downloadFile('/admin/export', {
                params: { type: 'customers', format: 'csv' },
                filename: 'customers.csv',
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
            placeholder="Name, email or company"
            value={filters.q}
            onChange={(event) => setFilters({ q: event.target.value })}
          />
        </FilterSearch>
        <FilterItem>
          <Select
            label="Status"
            placeholder="All statuses"
            options={CUSTOMER_STATUSES}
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
        onRowClick={(customer) => navigate(`/customers/${customer.id}`)}
        emptyTitle="No customers found"
        caption="Customers"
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
    </>
  )
}
