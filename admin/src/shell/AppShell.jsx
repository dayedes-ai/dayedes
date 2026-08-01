import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useHotkey } from '@/lib/hooks'
import { BadgeProvider } from './BadgeContext'
import Breadcrumbs from './Breadcrumbs'
import CommandPalette from './CommandPalette'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import styles from './shell.module.css'

const COLLAPSE_KEY = 'dyd_admin_sidebar_collapsed'

/**
 * The application shell. It contains zero feature knowledge — navigation and
 * routes are derived from the module registry.
 */
export default function AppShell() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [collapsed])

  useHotkey('k', () => setPaletteOpen((open) => !open), { meta: true })

  return (
    <BadgeProvider>
      <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />
        <div className={styles.main}>
          <Topbar onOpenPalette={() => setPaletteOpen(true)} />
          <Breadcrumbs />
          <main className={styles.canvas}>
            <Outlet />
          </main>
        </div>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </BadgeProvider>
  )
}
