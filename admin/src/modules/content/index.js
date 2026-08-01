import { lazy } from 'react'
import { FileTextIcon } from '@/icons'
import UnreadMessagesWidget from './components/UnreadMessagesWidget'

const PageList = lazy(() => import('./pages/PageList'))
const PageEditor = lazy(() => import('./pages/PageEditor'))
const FaqList = lazy(() => import('./pages/FaqList'))
const MessageInbox = lazy(() => import('./pages/MessageInbox'))
const LegalPanel = lazy(() => import('./pages/LegalPanel'))

export default {
  id: 'content',
  title: 'Content',
  icon: FileTextIcon,
  nav: {
    group: 'Content',
    order: 10,
    items: [
      { label: 'Pages', path: '/content', end: true },
      { label: 'FAQs', path: '/faqs', order: 20 },
      { label: 'Messages', path: '/messages', order: 30 },
      { label: 'Legal', path: '/content/legal', order: 40 },
    ],
  },
  permissions: [],
  routes: [
    { path: 'content', element: <PageList />, label: 'Pages' },
    { path: 'content/legal', element: <LegalPanel />, label: 'Legal' },
    { path: 'content/:key', element: <PageEditor />, label: 'Page', hidden: true },
    { path: 'faqs', element: <FaqList />, label: 'FAQs' },
    { path: 'messages', element: <MessageInbox />, label: 'Messages' },
  ],
  widgets: [{ id: 'unread-messages', area: 'dashboard', order: 30, component: UnreadMessagesWidget }],
}
