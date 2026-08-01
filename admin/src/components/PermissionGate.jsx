import { useAuth } from '@/auth/AuthContext'

/** Renders children only when the signed-in user holds every listed permission. */
export default function PermissionGate({ permissions = [], fallback = null, children }) {
  const { hasPermission } = useAuth()
  const allowed = permissions.every((key) => hasPermission(key))
  return allowed ? children : fallback
}
