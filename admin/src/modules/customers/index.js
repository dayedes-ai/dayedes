import { lazy } from 'react'
import { UsersIcon } from '@/icons'
import PendingApprovalsWidget from './components/PendingApprovalsWidget'

const CustomerList = lazy(() => import('./pages/CustomerList'))
const CustomerDetail = lazy(() => import('./pages/CustomerDetail'))
const ApprovalsQueue = lazy(() => import('./pages/ApprovalsQueue'))

export default {
  id: 'customers',
  title: 'Customers',
  icon: UsersIcon,
  nav: {
    group: 'Customers',
    order: 10,
    items: [
      { label: 'Approvals', path: '/approvals', badge: 'pendingApprovals', permissions: ['customers.read'] },
      { label: 'Customers', path: '/customers', order: 20 },
    ],
  },
  permissions: ['customers.read'],
  routes: [
    { path: 'approvals', element: <ApprovalsQueue />, label: 'Approvals' },
    { path: 'customers', element: <CustomerList />, label: 'Customers' },
    { path: 'customers/:id', element: <CustomerDetail />, label: 'Customer', hidden: true },
  ],
  widgets: [{ id: 'pending-approvals', area: 'dashboard', order: 10, component: PendingApprovalsWidget }],
}
