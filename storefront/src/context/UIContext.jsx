import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MAX_RECENT_SEARCHES, RECENT_SEARCHES_KEY } from '@/lib/constants';

const UIContext = createContext(null);

function readRecent() {
  try {
    const raw = window.sessionStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT_SEARCHES) : [];
  } catch {
    return [];
  }
}

export function UIProvider({ children }) {
  const [cartOpen, setCartOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState(readRecent);
  const location = useLocation();

  /* Close every transient surface on navigation. */
  useEffect(() => {
    setCartOpen(false);
    setNavOpen(false);
    setSearchOpen(false);
    setFiltersOpen(false);
  }, [location.pathname, location.search]);

  /* Lock body scroll while an overlay is open. */
  useEffect(() => {
    const locked = cartOpen || navOpen || searchOpen || filtersOpen;
    document.body.classList.toggle('dyd-no-scroll', locked);
    return () => document.body.classList.remove('dyd-no-scroll');
  }, [cartOpen, navOpen, searchOpen, filtersOpen]);

  /* Cmd/Ctrl-K opens search from anywhere. */
  useEffect(() => {
    function onKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pushRecentSearch = useCallback((term) => {
    const value = (term || '').trim();
    if (!value) return;
    setRecentSearches((current) => {
      const next = [value, ...current.filter((item) => item.toLowerCase() !== value.toLowerCase())]
        .slice(0, MAX_RECENT_SEARCHES);
      try {
        window.sessionStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        /* sessionStorage unavailable — recents stay in memory for this tab */
      }
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      window.sessionStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      /* no-op */
    }
  }, []);

  const value = useMemo(
    () => ({
      cartOpen,
      openCart: () => setCartOpen(true),
      closeCart: () => setCartOpen(false),
      navOpen,
      openNav: () => setNavOpen(true),
      closeNav: () => setNavOpen(false),
      toggleNav: () => setNavOpen((open) => !open),
      searchOpen,
      openSearch: () => setSearchOpen(true),
      closeSearch: () => setSearchOpen(false),
      filtersOpen,
      openFilters: () => setFiltersOpen(true),
      closeFilters: () => setFiltersOpen(false),
      recentSearches,
      pushRecentSearch,
      clearRecentSearches,
    }),
    [cartOpen, navOpen, searchOpen, filtersOpen, recentSearches, pushRecentSearch, clearRecentSearches],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used inside <UIProvider>');
  return ctx;
}
