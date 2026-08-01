import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Icon from '@/components/ui/Icon';
import Pagination from '@/components/ui/Pagination';
import Pill from '@/components/ui/Pill';
import ProductGrid from '@/components/product/ProductGrid';
import SortSelect from '@/components/product/SortSelect';
import { useProducts } from '@/lib/queries';
import { PAGE_SIZE } from '@/lib/constants';
import { useUI } from '@/context/UIContext';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { recentSearches, pushRecentSearch, clearRecentSearches } = useUI();

  const q = searchParams.get('q') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Number(searchParams.get('page') || 1);
  const [term, setTerm] = useState(q);

  useEffect(() => setTerm(q), [q]);
  useEffect(() => {
    if (q.trim()) pushRecentSearch(q.trim());
  }, [q, pushRecentSearch]);

  useSeo({
    title: q ? `Search — ${q}` : 'Search',
    description: 'Search the Dayedes collection by fabric, colour or silhouette.',
    noIndex: true,
  });

  const query = useMemo(() => ({ q, sort, page, limit: PAGE_SIZE }), [q, sort, page]);
  const { data, isLoading, isError, error, refetch } = useProducts(query, { enabled: Boolean(q) });

  const products = data?.items ?? [];
  const meta = data?.meta ?? null;

  function update(patch, resetPage = true) {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (!value) next.delete(key);
      else next.set(key, String(value));
    });
    if (resetPage) next.delete('page');
    setSearchParams(next);
  }

  function onSubmit(event) {
    event.preventDefault();
    update({ q: term.trim() });
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <p className="dyd-eyebrow dyd-muted">Search</p>
        <h1 className={styles.pageTitle}>{q ? `Results for “${q}”` : 'Search the collection'}</h1>
        <form onSubmit={onSubmit} className={styles.faqSearch} style={{ width: '100%', marginTop: 'var(--space-4)' }}>
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <label htmlFor="search-page-input" className="dyd-visually-hidden">
              Search the collection
            </label>
            <input
              id="search-page-input"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Linen, column dress, indigo…"
              style={{
                flex: 1,
                minHeight: 48,
                padding: 'var(--space-3) var(--space-4)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--color-surface)',
              }}
            />
            <Button type="submit">
              <Icon name="search" size={16} />
              Search
            </Button>
          </div>
        </form>
      </header>

      {!q ? (
        <>
          {recentSearches.length ? (
            <div style={{ marginBottom: 'var(--space-7)' }}>
              <p className="dyd-eyebrow dyd-muted" style={{ marginBottom: 'var(--space-3)' }}>
                Recent searches
              </p>
              <div className={styles.activeFilters}>
                {recentSearches.map((recent) => (
                  <Pill key={recent} onClick={() => update({ q: recent })}>
                    {recent}
                  </Pill>
                ))}
                <Button variant="link" onClick={clearRecentSearches}>
                  Clear
                </Button>
              </div>
            </div>
          ) : null}
          <EmptyState
            icon="search"
            title="What are you looking for?"
            description="Search by fabric, colour or silhouette — try “linen”, “column dress” or “indigo”."
            actions={
              <Button to="/shop" variant="secondary">
                Browse the collection
              </Button>
            }
          />
        </>
      ) : isError ? (
        <ErrorState title="Search is unavailable" error={error} onRetry={refetch} />
      ) : (
        <>
          <div className={styles.toolbar}>
            <span className={styles.resultCount} aria-live="polite">
              {isLoading
                ? 'Searching…'
                : `${meta?.total ?? products.length} ${(meta?.total ?? products.length) === 1 ? 'match' : 'matches'}`}
            </span>
            <SortSelect value={sort} onChange={(value) => update({ sort: value })} className={styles.sortField} />
          </div>

          <ProductGrid
            products={products}
            loading={isLoading}
            skeletonCount={8}
            emptyState={
              <EmptyState
                icon="search"
                title={`Nothing matches “${q}”`}
                description="Try a fabric, a colour or a silhouette. Our runs are short, so pieces do sell through."
                actions={
                  <>
                    <Button to="/shop">Browse everything</Button>
                    <Button to="/contact" variant="secondary">
                      Ask the client team
                    </Button>
                  </>
                }
              />
            }
          />

          {meta?.pages > 1 ? (
            <div className={styles.loadMore}>
              <Pagination
                page={meta.page}
                pages={meta.pages}
                onChange={(nextPage) => {
                  update({ page: nextPage }, false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
