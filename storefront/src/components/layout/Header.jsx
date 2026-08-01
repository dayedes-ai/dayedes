import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import cn from '@/lib/cn';
import Icon from '@/components/ui/Icon';
import Drawer from '@/components/ui/Drawer';
import Button from '@/components/ui/Button';
import { useUI } from '@/context/UIContext';
import { useAuth } from '@/context/AuthContext';
import { useCartState } from '@/context/CartContext';
import { useCategories, useCollections } from '@/lib/queries';
import { FALLBACK_NAV } from '@/lib/constants';
import styles from './layout.module.css';

function useScrolled(offset = 12) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > offset);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [offset]);
  return scrolled;
}

/** Merges live categories/collections into the mega-menu, falling back to constants. */
function useNavigation(enabled) {
  const categoriesQuery = useCategories({ enabled });
  const collectionsQuery = useCollections({ enabled });

  return useMemo(() => {
    const categories = categoriesQuery.data ?? [];
    const collections = collectionsQuery.data ?? [];
    if (!categories.length && !collections.length) return FALLBACK_NAV;

    const shopFallback = FALLBACK_NAV[0];
    const columns = [
      {
        heading: 'Categories',
        links: categories.length
          ? categories.slice(0, 6).map((category) => ({
              label: category.name,
              href: `/shop/${category.slug}`,
            }))
          : shopFallback.columns[0].links,
      },
      {
        heading: 'Collections',
        links: collections.length
          ? collections.slice(0, 6).map((collection) => ({
              label: collection.name,
              href: `/collections/${collection.slug}`,
            }))
          : shopFallback.columns[1].links,
      },
      shopFallback.columns[2],
    ];

    const featuredCollection = collections[0];
    return [
      { label: 'Shop', href: '/shop', columns },
      {
        label: 'Collections',
        href: featuredCollection ? `/collections/${featuredCollection.slug}` : '/shop',
      },
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ];
  }, [categoriesQuery.data, collectionsQuery.data]);
}

export default function Header() {
  const scrolled = useScrolled();
  const location = useLocation();
  const { openSearch, openCart, navOpen, openNav, closeNav } = useUI();
  const { isApproved, user, logout } = useAuth();
  const { itemCount } = useCartState();
  const navigation = useNavigation(isApproved);
  const [openMenu, setOpenMenu] = useState(null);
  const closeTimer = useRef();

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  useEffect(() => setOpenMenu(null), [location.pathname]);

  function scheduleClose() {
    closeTimer.current = window.setTimeout(() => setOpenMenu(null), 140);
  }
  function cancelClose() {
    window.clearTimeout(closeTimer.current);
  }

  return (
    <header className={cn(styles.header, scrolled ? styles.headerSolid : styles.headerFlat)}>
      <div className={styles.headerInner}>
        <div className={styles.actions} style={{ justifyContent: 'flex-start' }}>
          <button
            type="button"
            className={cn(styles.iconButton, styles.menuButton)}
            onClick={openNav}
            aria-label="Open menu"
            aria-expanded={navOpen}
          >
            <Icon name="menu" size={20} />
          </button>
          <Link to="/" className={cn(styles.logo, styles.desktopOnly)} aria-label="Dayedes — home">
            <img src="/logo-dayedes.png" alt="Dayedes" className={styles.logoImg} width="140" height="34" />
          </Link>
        </div>

        <div className={styles.headerCenter}>
          <nav className={styles.nav} aria-label="Primary">
            {navigation.map((item) => (
              <div
                key={item.label}
                className={styles.navItem}
                onMouseEnter={() => {
                  cancelClose();
                  if (item.columns) setOpenMenu(item.label);
                }}
                onMouseLeave={scheduleClose}
              >
                {item.columns ? (
                  <>
                    <NavLink
                      to={item.href}
                      className={({ isActive }) => cn(styles.navLink, isActive && styles.navLinkActive)}
                      aria-expanded={openMenu === item.label}
                      onFocus={() => setOpenMenu(item.label)}
                    >
                      {item.label}
                      <Icon name="chevronDown" size={13} />
                    </NavLink>
                    {openMenu === item.label ? (
                      <div
                        className={styles.mega}
                        onMouseEnter={cancelClose}
                        onMouseLeave={scheduleClose}
                      >
                        {item.columns.map((column) => (
                          <div key={column.heading}>
                            <p className={styles.megaHeading}>{column.heading}</p>
                            <ul className={styles.megaList}>
                              {column.links.map((link) => (
                                <li key={link.href + link.label}>
                                  <Link to={link.href} className={styles.megaLink}>
                                    {link.label}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <NavLink
                    to={item.href}
                    className={({ isActive }) => cn(styles.navLink, isActive && styles.navLinkActive)}
                  >
                    {item.label}
                  </NavLink>
                )}
              </div>
            ))}
          </nav>

          <Link to="/" className={cn(styles.logo, styles.mobileLogo)} aria-label="Dayedes — home">
            <img src="/logo-dayedes.png" alt="Dayedes" className={styles.logoImg} width="120" height="30" />
          </Link>
        </div>

        <div className={styles.actions}>
          <button type="button" className={styles.iconButton} onClick={openSearch} aria-label="Search (Command K)">
            <Icon name="search" size={20} />
          </button>
          <Link to="/wishlist" className={cn(styles.iconButton, styles.desktopOnly)} aria-label="Wishlist">
            <Icon name="heart" size={20} />
          </Link>
          <Link to="/account" className={styles.iconButton} aria-label={user ? 'Your account' : 'Sign in'}>
            <Icon name="user" size={20} />
          </Link>
          <button type="button" className={styles.iconButton} onClick={openCart} aria-label={`Shopping bag, ${itemCount} items`}>
            <Icon name="bag" size={20} />
            {itemCount > 0 ? <span className={styles.cartBadge}>{itemCount > 99 ? '99+' : itemCount}</span> : null}
          </button>
        </div>
      </div>

      <Drawer open={navOpen} onClose={closeNav} title="Menu" side="left">
        <div className={styles.mobileNav}>
          <div className={styles.mobileGroup}>
            <ul className={styles.mobileList}>
              {navigation.map((item) => (
                <li key={item.label}>
                  <Link to={item.href} className={cn(styles.mobileLink, styles.mobileLinkLarge)}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {navigation[0]?.columns?.map((column) => (
            <div className={styles.mobileGroup} key={column.heading}>
              <p className={styles.mobileHeading}>{column.heading}</p>
              <ul className={styles.mobileList}>
                {column.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link to={link.href} className={styles.mobileLink}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className={styles.mobileFooter}>
            <Button to="/account" variant="secondary" fullWidth>
              {user ? `${user.firstName}'s account` : 'Sign in'}
            </Button>
            <Button to="/wishlist" variant="ghost" fullWidth>
              Wishlist
            </Button>
            {user ? (
              <Button variant="link" onClick={() => logout()}>
                Sign out
              </Button>
            ) : null}
          </div>
        </div>
      </Drawer>
    </header>
  );
}
