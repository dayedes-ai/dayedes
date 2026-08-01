import { lazy } from 'react'
import { CartIcon } from '@/icons'

const OrderList = lazy(() => import('./pages/OrderList'))
const OrderDetail = lazy(() => import('./pages/OrderDetail'))
const OrderInvoice = lazy(() => import('./pages/OrderInvoice'))

export default {
  id: 'orders',
  title: 'Orders',
  icon: CartIcon,
  nav: { group: 'Sales', order: 10 },
  permissions: ['orders.read'],
  routes: [
    { path: 'orders', element: <OrderList />, label: 'Orders' },
    { path: 'orders/:id', element: <OrderDetail />, label: 'Order', hidden: true },
    { path: 'orders/:id/invoice', element: <OrderInvoice />, label: 'Invoice', hidden: true },
  ],
  widgets: [],
}
