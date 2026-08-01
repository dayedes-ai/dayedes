import { NavLink } from 'react-router-dom';
import cn from '@/lib/cn';
import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { useAuth } from '@/context/AuthContext';
import styles from '@/pages/pages.module.css';

const LINKS = [
  { to: '/account', label: 'Profile', end: true },
  { to: '/account/orders', label: 'Orders' },
  { to: '/account/addresses', label: 'Address book' },
  { to: '/wishlist', label: 'Wishlist' },
];

/** Shared chrome for every /account screen: breadcrumb, heading and side nav. */
export default function AccountShell({ title, lead, breadcrumb, actions, children }) {
  const { user, logout } = useAuth();

  return (
    <div className={styles.page}>
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Account', href: '/account' },
          ...(breadcrumb ? [{ label: breadcrumb }] : []),
        ]}
      />

      <header className={styles.pageHeader}>
        <p className="dyd-eyebrow dyd-muted">
          {user ? `${user.firstName} ${user.lastName}` : 'Your account'}
        </p>
        <h1 className={styles.pageTitle}>{title}</h1>
        {lead ? <p className={styles.pageLead}>{lead}</p> : null}
        {actions ? <div className={styles.orderActions}>{actions}</div> : null}
      </header>

      <div className={`${styles.accountLayout} ${styles.padBottom}`}>
        <nav className={styles.accountNav} aria-label="Account">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => cn(styles.accountNavLink, isActive && styles.accountNavActive)}
            >
              {link.label}
            </NavLink>
          ))}
          <div style={{ marginTop: 'var(--space-5)' }}>
            <Button variant="ghost" size="sm" onClick={() => logout()} fullWidth>
              <Icon name="logout" size={15} />
              Sign out
            </Button>
          </div>
        </nav>

        <div>{children}</div>
      </div>
    </div>
  );
}
