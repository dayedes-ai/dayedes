import { Link } from 'react-router-dom'
import { Badge, Card, EmptyState, Skeleton } from '@/components'
import { formatNumber } from '@/lib/format'
import { useInventory } from '../api'
import dashboardStyles from '../../dashboard/dashboard.module.css'

/** Dashboard widget contributed by the inventory module. */
export default function LowStockWidget() {
  const { data, isPending } = useInventory({ lowStock: 'true', limit: 6 })
  const rows = data?.rows || []

  return (
    <Card
      title="Low stock"
      subtitle="Variants at or below their threshold"
      actions={<Link to="/inventory?lowStock=true">View all</Link>}
    >
      {isPending ? (
        <Skeleton height={140} />
      ) : rows.length ? (
        <ul className={dashboardStyles.widgetList}>
          {rows.map((row) => (
            <li className={dashboardStyles.widgetItem} key={row.variantId}>
              <span className={dashboardStyles.topBody}>
                <Link to={`/products/${row.productId}`} className={dashboardStyles.topTitle}>
                  {row.productTitle}
                </Link>
                <span className={dashboardStyles.topMeta}>
                  {row.variantTitle} · {row.sku}
                </span>
              </span>
              <Badge tone={(row.inventoryQuantity ?? 0) <= 0 ? 'danger' : 'warning'}>
                {formatNumber(row.inventoryQuantity ?? 0)} left
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Everything is in stock" />
      )}
    </Card>
  )
}
