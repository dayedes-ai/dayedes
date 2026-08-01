import { Link } from 'react-router-dom'
import { Badge, Card, EmptyState, Skeleton } from '@/components'
import { formatDate, formatINR } from '@/lib/format'
import { useDiscounts } from '../api'
import dashboardStyles from '../../dashboard/dashboard.module.css'

/** Dashboard widget contributed by the discounts module. */
export default function ActiveDiscountsWidget() {
  const { data, isPending } = useDiscounts({ isActive: 'true', limit: 5 })
  const rows = data?.rows || []

  return (
    <Card title="Active discounts" actions={<Link to="/discounts">Manage</Link>}>
      {isPending ? (
        <Skeleton height={120} />
      ) : rows.length ? (
        <ul className={dashboardStyles.widgetList}>
          {rows.map((discount) => (
            <li className={dashboardStyles.widgetItem} key={discount.id}>
              <span className={dashboardStyles.topBody}>
                <span className={dashboardStyles.topTitle}>{discount.code}</span>
                <span className={dashboardStyles.topMeta}>
                  {discount.type === 'percentage'
                    ? `${discount.value}% off`
                    : discount.type === 'fixed'
                      ? `${formatINR(discount.value)} off`
                      : 'Free shipping'}
                  {discount.endsAt ? ` · ends ${formatDate(discount.endsAt)}` : ''}
                </span>
              </span>
              <Badge tone="accent">{discount.usageCount ?? 0} used</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No active discounts" />
      )}
    </Card>
  )
}
