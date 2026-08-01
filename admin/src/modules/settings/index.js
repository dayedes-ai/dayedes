import { lazy } from 'react'
import { SettingsIcon } from '@/icons'

const SettingsPage = lazy(() => import('./pages/SettingsPage'))

export default {
  id: 'settings',
  title: 'Settings',
  icon: SettingsIcon,
  nav: { group: 'System', order: 30 },
  permissions: ['settings.write'],
  routes: [{ path: 'settings', element: <SettingsPage />, label: 'Settings' }],
  widgets: [],
}
