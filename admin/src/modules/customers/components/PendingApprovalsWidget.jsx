import { Link } from 'react-router-dom'
import { Badge, Card, EmptyState, Skeleton } from '@/components'
import { formatRelative, fullName } from '@/lib/format'
import { useCustomers } from '../api'
import dashboardStyles from '../../dashboard/dashboard.module.css'

/** Dashboard widget contributed by the customers module. */
export default function PendingApprovalsWidget() {
  const { data, isPending } = useCustomers({ status: 'pending', limit: 5 })
  const rows = data?.rows || []

  return (
    <Card
      title="Pending approvals"
      subtitle="Registrations awaiting review"
      actions={<Link to="/approvals">Open queue</Link>}
    >
      {isPending ? (
        <Skeleton height={140} />
      ) : rows.length ? (
        <ul className={dashboardStyles.widgetList}>
          {rows.map((customer) => (
            <li className={dashboardStyles.widgetItem} key={customer.id}>
              <span className={dashboardStyles.topBody}>
                <Link to={`/customers/${customer.id}`} className={dashboardStyles.topTitle}>
                  {fullName(customer)}
                </Link>
                <span className={dashboardStyles.topMeta}>{customer.email}</span>
              </span>
              <Badge tone="warning">{formatRelative(customer.createdAt)}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Queue is clear" />
      )}
    </Card>
  )
}
