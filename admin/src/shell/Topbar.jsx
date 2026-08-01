import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { BellIcon, ChevronDownIcon, LogoutIcon, SearchIcon, SettingsIcon } from '@/icons'
import { initials, titleCase } from '@/lib/format'
import { useOnClickOutside } from '@/lib/hooks'
import { useBadges } from './BadgeContext'
import styles from './shell.module.css'

export default function Topbar({ onOpenPalette }) {
  const { user, logout, hasPermission } = useAuth()
  const { pendingApprovals } = useBadges()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const navigate = useNavigate()
  useOnClickOutside(menuRef, () => setMenuOpen(false))

  return (
    <header className={`${styles.topbar} dyd-no-print`}>
      <button type="button" className={styles.searchTrigger} onClick={onOpenPalette}>
        <SearchIcon size={15} />
        <span>Search orders, products, customers</span>
        <kbd className={styles.kbd}>⌘K</kbd>
      </button>

      <span className={styles.topSpacer} />

      {hasPermission('customers.read') ? (
        <Link
          to="/approvals"
          className={styles.iconButton}
          aria-label={`Pending approvals${pendingApprovals ? `: ${pendingApprovals}` : ''}`}
        >
          <BellIcon size={18} />
          {pendingApprovals > 0 ? (
            <span className={styles.bellCount} aria-hidden="true">
              {pendingApprovals > 99 ? '99+' : pendingApprovals}
            </span>
          ) : null}
        </Link>
      ) : null}

      <div className={styles.userMenu} ref={menuRef}>
        <button
          type="button"
          className={styles.userButton}
          onClick={() => setMenuOpen((open) => !open)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
        >
          <span className={styles.avatar} aria-hidden="true">
            {initials(user?.firstName, user?.lastName)}
          </span>
          <span className={styles.userName}>{user?.firstName || user?.email}</span>
          <ChevronDownIcon size={14} />
        </button>
        {menuOpen ? (
          <div className={styles.menu} role="menu">
            <div className={styles.menuHeader}>
              <div className={styles.menuName}>
                {user?.firstName} {user?.lastName}
              </div>
              <div className={styles.menuMeta}>{user?.email}</div>
              <div className={styles.menuMeta}>{titleCase(user?.role || '')}</div>
            </div>
            {hasPermission('settings.write') ? (
              <Link to="/settings" className={styles.menuItem} role="menuitem" onClick={() => setMenuOpen(false)}>
                <SettingsIcon size={15} />
                Store settings
              </Link>
            ) : null}
            <button
              type="button"
              className={styles.menuItem}
              role="menuitem"
              onClick={async () => {
                setMenuOpen(false)
                await logout()
                navigate('/login', { replace: true })
              }}
            >
              <LogoutIcon size={15} />
              Sign out
            </button>
          </div>
        ) : null}
      </div>
    </header>
  )
}
