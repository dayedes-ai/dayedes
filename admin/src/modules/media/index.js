import { lazy } from 'react'
import { ImageIcon } from '@/icons'

const MediaLibrary = lazy(() => import('./pages/MediaLibrary'))

export default {
  id: 'media',
  title: 'Media',
  icon: ImageIcon,
  nav: { group: 'Catalog', order: 40 },
  permissions: ['media.write'],
  routes: [{ path: 'media', element: <MediaLibrary />, label: 'Media' }],
  widgets: [],
}
