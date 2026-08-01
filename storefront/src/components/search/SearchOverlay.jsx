import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import cn from '@/lib/cn';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Pill from '@/components/ui/Pill';
import Spinner from '@/components/ui/Spinner';
import useFocusTrap from '@/components/ui/useFocusTrap';
import { formatINR } from '@/lib/money';
import { useSearchSuggest } from '@/lib/queries';
import { useUI } from '@/context/UIContext';
import { useAuth } from '@/context/AuthContext';
import styles from './search.module.css';

function useDebounced(value, delay = 220) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function SearchOverlay() {
  const { searchOpen, closeSearch, recentSearches, pushRecentSearch, clearRecentSearches } = useUI();
  const { isApproved } = useAuth();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [cursor, setCursor] = useState(-1);
  const debounced = useDebounced(term);

  const handleEscape = useCallback(() => closeSearch(), [closeSearch]);
  const trapRef = useFocusTrap({ active: searchOpen, onEscape: handleEscape });

  const { data, isFetching } = useSearchSuggest(debounced, { enabled: isApproved && debounced.trim().length >= 2 });
  const products = useMemo(() => data?.products ?? [], [data]);

  useEffect(() => {
    if (!searchOpen) {
      setTerm('');
      setCursor(-1);
    }
  }, [searchOpen]);

  useEffect(() => setCursor(-1), [debounced]);

  const submit = useCallback(
    (value) => {
      const query = (value ?? term).trim();
      if (!query) return;
      pushRecentSearch(query);
      closeSearch();
      navigate(`/search?q=${encodeURIComponent(query)}`);
    },
    [closeSearch, navigate, pushRecentSearch, term],
  );

  function onKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setCursor((index) => Math.min(index + 1, products.length - 1));
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setCursor((index) => Math.max(index - 1, -1));
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (cursor >= 0 && products[cursor]) {
        pushRecentSearch(term.trim());
        closeSearch();
        navigate(`/product/${products[cursor].slug}`);
      } else {
        submit();
      }
    }
  }

  if (!searchOpen) return null;

  const hasQuery = debounced.trim().length >= 2;
  const noResults =
    hasQuery && !isFetching && !products.length && !data?.categories?.length && !data?.collections?.length;

  return createPortal(
    <>
      <div className={styles.overlay} onMouseDown={closeSearch} aria-hidden="true" />
      <div className={styles.panel} ref={trapRef} role="dialog" aria-modal="true" aria-label="Search the collection">
        <div className={styles.searchRow}>
          <Icon name="search" size={22} />
          <input
            className={styles.searchInput}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search dresses, linen, indigo…"
            aria-label="Search the collection"
            autoComplete="off"
            data-autofocus
          />
          {isFetching ? <Spinner size="sm" label="Searching" /> : null}
          <span className={styles.kbd}>Esc</span>
          <button type="button" onClick={closeSearch} aria-label="Close search">
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className={styles.body}>
          {!isApproved ? (
            <p className={styles.status}>
              Search opens once your Dayedes account is approved.{' '}
              <Link to="/login" style={{ textDecoration: 'underline' }}>
                Sign in
              </Link>
            </p>
          ) : !hasQuery ? (
            <>
              {recentSearches.length ? (
                <div className={styles.group}>
                  <p className={styles.groupHeading}>Recent searches</p>
                  <div className={styles.recentRow}>
                    {recentSearches.map((recent) => (
                      <Pill key={recent} onClick={() => submit(recent)}>
                        {recent}
                      </Pill>
                    ))}
                  </div>
                  <div className={styles.footerRow}>
                    <span className="dyd-muted">Cleared when you close this tab.</span>
                    <Button variant="link" onClick={clearRecentSearches}>
                      Clear recent
                    </Button>
                  </div>
                </div>
              ) : (
                <p className={styles.status}>
                  Type at least two characters. Try “linen”, “column dress” or “indigo”.
                </p>
              )}
            </>
          ) : noResults ? (
            <div className={styles.status}>
              <p>
                Nothing matches <strong>{debounced}</strong>.
              </p>
              <p style={{ marginTop: 'var(--space-3)' }}>
                Try a fabric, a colour or a silhouette — or{' '}
                <Link to="/shop" onClick={closeSearch} style={{ textDecoration: 'underline' }}>
                  browse the full collection
                </Link>
                .
              </p>
            </div>
          ) : (
            <>
              {products.length ? (
                <div className={styles.group}>
                  <p className={styles.groupHeading}>Products</p>
                  <div className={styles.results}>
                    {products.map((product, index) => (
                      <Link
                        key={product.id}
                        to={`/product/${product.slug}`}
                        className={cn(styles.result, index === cursor && styles.resultActive)}
                        onClick={() => {
                          pushRecentSearch(term.trim());
                          closeSearch();
                        }}
                      >
                        <span className={styles.resultMedia}>
                          {product.thumbnail ? <img src={product.thumbnail} alt="" loading="lazy" /> : null}
                        </span>
                        <span>
                          <span className={styles.resultTitle}>{product.title}</span>
                        </span>
                        <span className={styles.resultPrice}>{formatINR(product.price)}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              {data?.categories?.length ? (
                <div className={styles.group}>
                  <p className={styles.groupHeading}>Categories</p>
                  <div className={styles.linkRow}>
                    {data.categories.map((category) => (
                      <Link
                        key={category.id || category.slug}
                        to={`/shop/${category.slug}`}
                        className={styles.linkChip}
                        onClick={closeSearch}
                      >
                        {category.name}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              {data?.collections?.length ? (
                <div className={styles.group}>
                  <p className={styles.groupHeading}>Collections</p>
                  <div className={styles.linkRow}>
                    {data.collections.map((collection) => (
                      <Link
                        key={collection.id || collection.slug}
                        to={`/collections/${collection.slug}`}
                        className={styles.linkChip}
                        onClick={closeSearch}
                      >
                        {collection.name}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className={styles.footerRow}>
                <span className="dyd-muted">Press Enter to see every match</span>
                <Button variant="link" onClick={() => submit()}>
                  View all results
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </>,
    document.body,
  );
}
