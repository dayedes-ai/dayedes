import { Link } from 'react-router-dom'
import { EmptyState } from '@/components'
import { ShieldIcon } from '@/icons'
import { useAuth } from './AuthContext'

/** Route guard. Blocks the element when the user lacks a required permission. */
export default function RequirePermission({ permissions = [], children }) {
  const { hasEveryPermission } = useAuth()
  if (hasEveryPermission(permissions)) return children
  return (
    <EmptyState
      icon={<ShieldIcon size={20} />}
      title="You do not have access to this area"
      description={`This screen requires: ${permissions.join(', ')}. Ask an administrator to grant the permission.`}
      action={<Link to="/">Back to dashboard</Link>}
    />
  )
}
