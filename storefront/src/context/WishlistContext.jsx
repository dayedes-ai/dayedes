import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';

/**
 * The API has no wishlist endpoint yet (see API_CONTRACT §2), so the list lives
 * in memory for the session and is mirrored to sessionStorage so a reload inside
 * the same tab does not lose it. Swap `read`/`persist` for API calls when the
 * server ships `/api/wishlist`.
 */
const STORAGE_KEY = 'dyd_wishlist';
const WishlistContext = createContext(null);

function read() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const [items, setItems] = useState(read);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* sessionStorage unavailable — the list stays in memory */
    }
  }, [items]);

  const has = useCallback((id) => items.some((item) => item.id === id), [items]);

  const toggle = useCallback((product) => {
    if (!product?.id) return;
    setItems((current) => {
      const exists = current.some((item) => item.id === product.id);
      if (exists) {
        toast('Removed from your wishlist');
        return current.filter((item) => item.id !== product.id);
      }
      toast.success('Saved to your wishlist');
      return [
        {
          id: product.id,
          slug: product.slug,
          title: product.title,
          thumbnail: product.thumbnail || product.images?.[0]?.url || '',
          priceRange: product.priceRange,
          compareAtPrice: product.compareAtPrice ?? null,
        },
        ...current,
      ];
    });
  }, []);

  const remove = useCallback((id) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({ items, count: items.length, has, toggle, remove, clear }),
    [items, has, toggle, remove, clear],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside <WishlistProvider>');
  return ctx;
}
