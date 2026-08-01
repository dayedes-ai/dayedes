import { lazy } from 'react'
import { TagIcon } from '@/icons'

const ProductList = lazy(() => import('./pages/ProductList'))
const ProductForm = lazy(() => import('./pages/ProductForm'))

export default {
  id: 'products',
  title: 'Products',
  icon: TagIcon,
  nav: { group: 'Catalog', order: 10 },
  permissions: ['products.read'],
  routes: [
    { path: 'products', element: <ProductList />, label: 'Products' },
    {
      path: 'products/new',
      element: <ProductForm />,
      label: 'New product',
      permissions: ['products.write'],
      hidden: true,
    },
    { path: 'products/:id', element: <ProductForm />, label: 'Product', hidden: true },
  ],
  widgets: [],
}
