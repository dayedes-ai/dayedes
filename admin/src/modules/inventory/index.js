import { lazy } from 'react'
import { BoxIcon } from '@/icons'
import LowStockWidget from './components/LowStockWidget'

const InventoryList = lazy(() => import('./pages/InventoryList'))

export default {
  id: 'inventory',
  title: 'Inventory',
  icon: BoxIcon,
  nav: { group: 'Catalog', order: 20 },
  permissions: ['products.read'],
  routes: [{ path: 'inventory', element: <InventoryList />, label: 'Inventory' }],
  widgets: [{ id: 'low-stock', area: 'dashboard', order: 20, component: LowStockWidget }],
}
