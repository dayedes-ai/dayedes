import { lazy } from 'react'
import { ShieldIcon } from '@/icons'

const UserList = lazy(() => import('./pages/UserList'))

export default {
  id: 'users',
  title: 'Users & roles',
  icon: ShieldIcon,
  nav: { group: 'System', order: 10 },
  permissions: ['users.write'],
  routes: [{ path: 'users', element: <UserList />, label: 'Users & roles' }],
  widgets: [],
}
