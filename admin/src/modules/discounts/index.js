import { lazy } from 'react'
import { PercentIcon } from '@/icons'
import ActiveDiscountsWidget from './components/ActiveDiscountsWidget'

const DiscountList = lazy(() => import('./pages/DiscountList'))

export default {
  id: 'discounts',
  title: 'Discounts',
  icon: PercentIcon,
  nav: { group: 'Sales', order: 20 },
  permissions: ['discounts.write'],
  routes: [{ path: 'discounts', element: <DiscountList />, label: 'Discounts' }],
  widgets: [{ id: 'active-discounts', area: 'dashboard', order: 40, component: ActiveDiscountsWidget }],
}
