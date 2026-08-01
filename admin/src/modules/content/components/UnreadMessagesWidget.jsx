import { Link } from 'react-router-dom'
import { Badge, Card, EmptyState, Skeleton } from '@/components'
import { formatRelative, truncate } from '@/lib/format'
import { useMessages } from '../api'
import dashboardStyles from '../../dashboard/dashboard.module.css'

/** Dashboard widget contributed by the content module. */
export default function UnreadMessagesWidget() {
  const { data, isPending } = useMessages({ status: 'new', limit: 5 })
  const rows = data?.rows || []

  return (
    <Card title="New messages" actions={<Link to="/messages">Open inbox</Link>}>
      {isPending ? (
        <Skeleton height={120} />
      ) : rows.length ? (
        <ul className={dashboardStyles.widgetList}>
          {rows.map((message) => (
            <li className={dashboardStyles.widgetItem} key={message.id}>
              <span className={dashboardStyles.topBody}>
                <span className={dashboardStyles.topTitle}>{message.subject || message.name}</span>
                <span className={dashboardStyles.topMeta}>{truncate(message.message, 60)}</span>
              </span>
              <Badge tone="warning">{formatRelative(message.createdAt)}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No new messages" />
      )}
    </Card>
  )
}
