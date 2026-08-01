import { useMemo } from 'react'
import { useAuth } from '@/auth/AuthContext'
import { ErrorBoundary } from '@/components'
import { collectWidgets } from '@/modules/registry'
import styles from './shell.module.css'

/**
 * Renders every widget contributed to `area` by the module registry.
 * Modules opt in with `widgets: [{ id, area, order, component }]`.
 */
export default function WidgetSlot({ area = 'dashboard' }) {
  const { hasEveryPermission } = useAuth()
  const widgets = useMemo(() => collectWidgets(area, hasEveryPermission), [area, hasEveryPermission])

  if (!widgets.length) return null

  return (
    <div className={styles.widgetGrid}>
      {widgets.map(({ id, component: Widget }) => (
        <ErrorBoundary key={id}>
          <Widget />
        </ErrorBoundary>
      ))}
    </div>
  )
}
