import { lazy } from 'react'
import { DashboardIcon } from '@/icons'

const Dashboard = lazy(() => import('./pages/Dashboard'))

/** @type {import('@/modules/registry').ModuleManifest} */
export default {
  id: 'dashboard',
  title: 'Dashboard',
  icon: DashboardIcon,
  // No group -> rendered above the grouped sections in the sidebar.
  nav: { group: null, order: 0 },
  permissions: [],
  routes: [{ path: '', element: <Dashboard />, index: true, label: 'Dashboard' }],
  widgets: [],
}
