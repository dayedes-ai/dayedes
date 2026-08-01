import { lazy } from 'react'
import { UploadIcon } from '@/icons'

const ImportWizard = lazy(() => import('./pages/ImportWizard'))

export default {
  id: 'import',
  title: 'Import',
  icon: UploadIcon,
  nav: { group: 'Catalog', order: 30 },
  permissions: ['products.write'],
  routes: [{ path: 'import', element: <ImportWizard />, label: 'Import' }],
  widgets: [],
}
