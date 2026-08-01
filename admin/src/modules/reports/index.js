import { lazy } from 'react'
import { ChartIcon } from '@/icons'

const ReportList = lazy(() => import('./pages/ReportList'))
const ReportView = lazy(() => import('./pages/ReportView'))

export default {
  id: 'reports',
  title: 'Reports',
  icon: ChartIcon,
  nav: { group: 'Insights', order: 10 },
  permissions: ['reports.read'],
  routes: [
    { path: 'reports', element: <ReportList />, label: 'Reports' },
    { path: 'reports/:report', element: <ReportView />, label: 'Report', hidden: true },
  ],
  widgets: [],
}
