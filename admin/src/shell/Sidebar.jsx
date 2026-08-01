import { useMemo } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { ChevronLeftIcon, ChevronRightIcon } from '@/icons'
import { buildNavigation } from '@/modules/registry'
import { useBadges } from './BadgeContext'
import styles from './shell.module.css'

export default function Sidebar({ collapsed, onToggle }) {
  const { hasEveryPermission } = useAuth()
  const badges = useBadges()

  // The sidebar is derived entirely from the module registry.
  const sections = useMemo(() => buildNavigation(hasEveryPermission), [hasEveryPermission])

  function renderItem(item) {
    const Icon = item.icon
    const count = item.badge ? badges[item.badge] : 0
    return (
      <li key={`${item.moduleId}-${item.path}`}>
        <NavLink
          to={item.path}
          end={item.end ?? item.path === '/'}
          className={({ isActive }) =>
            `${styles.navItem} ${item.child ? styles.navChild : ''} ${isActive ? styles.navItemActive : ''}`
          }
          title={collapsed ? item.label : undefined}
        >
          {!item.child ? (
            <span className={styles.navIcon}>{Icon ? <Icon size={17} /> : null}</span>
          ) : null}
          <span className={`${styles.navLabel} ${collapsed ? styles.collapsedHide : ''}`}>
            {item.label}
          </span>
          {count > 0 && !collapsed ? <span className={styles.navBadge}>{count}</span> : null}
        </NavLink>
      </li>
    )
  }

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <NavLink to="/" className={styles.brandLink} aria-label="Dayedes admin home">
          {collapsed ? (
            <span className={styles.brandMark}>D</span>
          ) : (
            <img src="/logo-dayedes.png" alt="Dayedes" className={styles.brandLogo} />
          )}
        </NavLink>
        <button
          type="button"
          className={styles.collapseButton}
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-pressed={collapsed}
        >
          {collapsed ? <ChevronRightIcon size={16} /> : <ChevronLeftIcon size={16} />}
        </button>
      </div>

      <nav className={styles.nav} aria-label="Admin sections">
        {sections.map((section, index) => (
          <div className={styles.navGroup} key={section.group || `top-${index}`}>
            {section.group && !collapsed ? (
              <div className={styles.navGroupLabel}>{section.group}</div>
            ) : null}
            <ul className={styles.navList}>{section.items.map(renderItem)}</ul>
          </div>
        ))}
      </nav>

      <div className={styles.sidebarFooter}>
        <span className={collapsed ? styles.collapsedHide : ''}>Dayedes admin</span>
      </div>
    </aside>
  )
}
