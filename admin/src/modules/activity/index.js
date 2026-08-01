import { lazy } from 'react'
import { ActivityIcon } from '@/icons'

const ActivityLog = lazy(() => import('./pages/ActivityLog'))

export default {
  id: 'activity',
  title: 'Activity',
  icon: ActivityIcon,
  nav: { group: 'System', order: 20 },
  permissions: [],
  routes: [{ path: 'activity', element: <ActivityLog />, label: 'Activity' }],
  widgets: [],
}
