import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '@/auth/AuthContext'
import {
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  StatCard,
  StatusPill,
} from '@/components'
import { assetUrl } from '@/lib/api'
import { formatDate, formatINR, formatNumber, titleCase } from '@/lib/format'
import { useUrlFilters } from '@/lib/hooks'
import WidgetSlot from '@/shell/WidgetSlot'
import { useDashboard } from '../api'
import styles from '../dashboard.module.css'

const RANGES = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: '12m', label: '12 months' },
]

export default function Dashboard() {
  const [filters, setFilters] = useUrlFilters({ range: '30d' })
  const { user } = useAuth()
  const { data, isPending, error, refetch } = useDashboard(filters.range)

  const kpis = data?.kpis || {}
  const series = data?.revenueSeries || []
  const statusBreakdown = data?.statusBreakdown || []
  const maxStatus = Math.max(1, ...statusBreakdown.map((s) => s.count || 0))

  const orderColumns = [
    {
      key: 'orderNumber',
      header: 'Order',
      render: (order) => <Link to={`/orders/${order.id}`}>{order.orderNumber}</Link>,
    },
    { key: 'email', header: 'Customer' },
    { key: 'status', header: 'Status', render: (order) => <StatusPill status={order.status} /> },
    {
      key: 'total',
      header: 'Total',
      align: 'numeric',
      render: (order) => formatINR(order.total),
    },
    {
      key: 'placedAt',
      header: 'Placed',
      render: (order) => formatDate(order.placedAt || order.createdAt),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back${user?.firstName ? `, ${user.firstName}` : ''}`}
        description="Store performance, fulfilment health and everything each module wants you to see."
        actions={
          <div className={styles.rangeTabs} role="group" aria-label="Dashboard range">
            {RANGES.map((range) => (
              <button
                key={range.id}
                type="button"
                className={`${styles.rangeButton} ${filters.range === range.id ? styles.rangeActive : ''}`}
                aria-pressed={filters.range === range.id}
                onClick={() => setFilters({ range: range.id })}
              >
                {range.label}
              </button>
            ))}
          </div>
        }
      />

      {error ? <ErrorState error={error} onRetry={refetch} /> : null}

      <div className={styles.kpiGrid}>
        <StatCard
          label="Revenue"
          value={formatINR(kpis.revenue?.value ?? 0, { compact: true })}
          delta={kpis.revenue?.deltaPct}
          loading={isPending}
        />
        <StatCard
          label="Orders"
          value={formatNumber(kpis.orders?.value ?? 0)}
          delta={kpis.orders?.deltaPct}
          loading={isPending}
        />
        <StatCard
          label="Average order"
          value={formatINR(kpis.aov?.value ?? 0, { compact: true })}
          delta={kpis.aov?.deltaPct}
          loading={isPending}
        />
        <StatCard
          label="New customers"
          value={formatNumber(kpis.newCustomers?.value ?? 0)}
          delta={kpis.newCustomers?.deltaPct}
          loading={isPending}
        />
        <StatCard
          label="Pending approvals"
          value={formatNumber(kpis.pendingApprovals ?? 0)}
          hint="Awaiting review"
          loading={isPending}
        />
        <StatCard
          label="Low stock"
          value={formatNumber(kpis.lowStock ?? 0)}
          hint="Variants at or below threshold"
          loading={isPending}
        />
      </div>

      <div className={styles.chartRow}>
        <Card title="Revenue" subtitle={`Last ${filters.range}`}>
          <div className={styles.chartBox}>
            {isPending ? (
              <Skeleton height="100%" />
            ) : series.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="var(--color-border)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value) => formatDate(value, 'd MMM')}
                    stroke="var(--color-text-muted)"
                    fontSize={11}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="var(--color-text-muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => formatINR(value, { compact: true })}
                    width={78}
                  />
                  <Tooltip
                    formatter={(value, name) =>
                      name === 'revenue' ? [formatINR(value), 'Revenue'] : [formatNumber(value), 'Orders']
                    }
                    labelFormatter={(value) => formatDate(value)}
                    contentStyle={{
                      background: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="var(--color-primary)"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="orders"
                    stroke="var(--color-accent)"
                    strokeWidth={1.5}
                    dot={false}
                    yAxisId={0}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title="No revenue in this range" />
            )}
          </div>
        </Card>

        <Card title="Order status" subtitle="Current breakdown">
          {isPending ? (
            <Skeleton height={200} />
          ) : statusBreakdown.length ? (
            <>
              <div className={styles.statusList}>
                {statusBreakdown.map((row) => (
                  <div className={styles.statusRow} key={row.status}>
                    <StatusPill status={row.status} />
                    <span className={styles.statusTrack}>
                      <span
                        className={styles.statusBar}
                        style={{ width: `${Math.round(((row.count || 0) / maxStatus) * 100)}%` }}
                      />
                    </span>
                    <span className={styles.statusCount}>{formatNumber(row.count)}</span>
                  </div>
                ))}
              </div>
              <div style={{ height: 120, marginTop: 'var(--space-4)' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusBreakdown}>
                    <XAxis
                      dataKey="status"
                      tickFormatter={titleCase}
                      stroke="var(--color-text-muted)"
                      fontSize={10}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [formatNumber(value), 'Orders']}
                      labelFormatter={titleCase}
                      contentStyle={{
                        background: 'var(--color-surface)',
                        border: '1px solid var(--color-border)',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" fill="var(--color-accent)" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <EmptyState title="No orders yet" />
          )}
        </Card>
      </div>

      <div className={styles.listRow}>
        <Card title="Top products" subtitle="By revenue in range">
          {isPending ? (
            <Skeleton height={180} />
          ) : data?.topProducts?.length ? (
            <ul className={styles.topList}>
              {data.topProducts.map((product) => (
                <li className={styles.topItem} key={product.id}>
                  {product.thumbnail ? (
                    <img src={assetUrl(product.thumbnail)} alt="" className={styles.topThumb} />
                  ) : (
                    <span className={styles.topThumb} />
                  )}
                  <span className={styles.topBody}>
                    <Link to={`/products/${product.id}`} className={styles.topTitle}>
                      {product.title}
                    </Link>
                    <span className={styles.topMeta}>{formatNumber(product.unitsSold)} sold</span>
                  </span>
                  <span className={styles.topValue}>{formatINR(product.revenue, { compact: true })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No sales in this range" />
          )}
        </Card>

        <Card title="Recent orders" flush>
          <DataTable
            columns={orderColumns}
            rows={data?.recentOrders || []}
            loading={isPending}
            error={error}
            onRetry={refetch}
            emptyTitle="No orders yet"
            skeletonRows={5}
          />
        </Card>
      </div>

      {/* Slot filled by every module that contributes a dashboard widget. */}
      <WidgetSlot area="dashboard" />
    </>
  )
}
