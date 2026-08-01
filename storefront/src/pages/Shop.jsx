import { useCallback, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Icon from '@/components/ui/Icon';
import Pagination from '@/components/ui/Pagination';
import Pill from '@/components/ui/Pill';
import ProductGrid from '@/components/product/ProductGrid';
import ProductFilters, { ProductFiltersDrawer } from '@/components/product/ProductFilters';
import SortSelect from '@/components/product/SortSelect';
import { useCategories, useCollection, useProducts } from '@/lib/queries';
import { PAGE_SIZE } from '@/lib/constants';
import { useUI } from '@/context/UIContext';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const LIST_KEYS = ['size', 'color', 'tags'];

function readFilters(searchParams, extra) {
  const filters = { ...extra };
  ['q', 'size', 'color', 'tags', 'sort'].forEach((key) => {
    const value = searchParams.get(key);
    if (value) filters[key] = value;
  });
  ['minPrice', 'maxPrice', 'page'].forEach((key) => {
    const value = searchParams.get(key);
    if (value) filters[key] = Number(value);
  });
  if (!filters.sort) filters.sort = 'newest';
  if (!filters.page) filters.page = 1;
  const category = searchParams.get('category');
  if (category && !extra.category) filters.category = category;
  return filters;
}

export default function Shop({ mode = 'category' }) {
  const { categorySlug, slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { openFilters } = useUI();

  const routeFilters = useMemo(() => {
    if (mode === 'collection' && slug) return { collection: slug };
    if (categorySlug) return { category: categorySlug };
    return {};
  }, [mode, slug, categorySlug]);

  const filters = useMemo(() => readFilters(searchParams, routeFilters), [searchParams, routeFilters]);

  const categoriesQuery = useCategories();
  const collectionQuery = useCollection(mode === 'collection' ? slug : undefined);

  const query = useMemo(() => {
    const { page, ...rest } = filters;
    return { ...rest, page, limit: PAGE_SIZE };
  }, [filters]);

  const { data, isLoading, isFetching, isError, error, refetch } = useProducts(query);
  const products = data?.items ?? [];
  const meta = data?.meta ?? null;
  const facets = meta?.facets ?? null;

  const activeCategory = useMemo(() => {
    const list = categoriesQuery.data ?? [];
    const flat = [];
    const walk = (nodes) => {
      nodes.forEach((node) => {
        flat.push(node);
        if (node.children?.length) walk(node.children);
      });
    };
    walk(list);
    return flat.find((category) => category.slug === filters.category) ?? null;
  }, [categoriesQuery.data, filters.category]);

  const heading =
    mode === 'collection'
      ? collectionQuery.data?.name || 'Collection'
      : activeCategory?.name || 'The collection';

  const description =
    mode === 'collection'
      ? collectionQuery.data?.description ||
        'A short, considered edit — restocked rarely and rarely repeated.'
      : activeCategory?.description ||
        'Every piece is cut in a run of forty to sixty, finished by hand in our Mumbai atelier.';

  useSeo({
    title: heading,
    description,
  });

  const updateParams = useCallback(
    (patch, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(patch).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) {
          next.delete(key);
        } else {
          next.set(key, Array.isArray(value) ? value.join(',') : String(value));
        }
      });
      if (resetPage) next.delete('page');
      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams],
  );

  const activeChips = useMemo(() => {
    const chips = [];
    LIST_KEYS.forEach((key) => {
      const raw = searchParams.get(key);
      if (!raw) return;
      raw
        .split(',')
        .filter(Boolean)
        .forEach((value) => {
          chips.push({
            key,
            value,
            label: value,
            onRemove: () => {
              const remaining = raw.split(',').filter((item) => item && item !== value);
              updateParams({ [key]: remaining });
            },
          });
        });
    });
    if (!routeFilters.category && searchParams.get('category')) {
      chips.push({
        key: 'category',
        value: searchParams.get('category'),
        label: activeCategory?.name || searchParams.get('category'),
        onRemove: () => updateParams({ category: undefined }),
      });
    }
    if (searchParams.get('minPrice') || searchParams.get('maxPrice')) {
      const min = searchParams.get('minPrice');
      const max = searchParams.get('maxPrice');
      chips.push({
        key: 'price',
        value: 'price',
        label: `₹${min ? Math.round(Number(min) / 100) : 0} – ₹${max ? Math.round(Number(max) / 100) : '∞'}`,
        onRemove: () => updateParams({ minPrice: undefined, maxPrice: undefined }),
      });
    }
    if (searchParams.get('q')) {
      chips.push({
        key: 'q',
        value: searchParams.get('q'),
        label: `“${searchParams.get('q')}”`,
        onRemove: () => updateParams({ q: undefined }),
      });
    }
    return chips;
  }, [searchParams, updateParams, routeFilters.category, activeCategory]);

  const clearAll = () => {
    const next = new URLSearchParams();
    const sort = searchParams.get('sort');
    if (sort) next.set('sort', sort);
    setSearchParams(next);
  };

  const filterPanelProps = {
    facets,
    value: filters,
    loading: isLoading && !facets,
    hideCategories: Boolean(routeFilters.category || mode === 'collection'),
    onChange: (patch) => updateParams(patch),
    onClear: activeChips.length ? clearAll : undefined,
  };

  const breadcrumbs = [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    ...(mode === 'collection'
      ? [{ label: heading }]
      : activeCategory
        ? [{ label: activeCategory.name }]
        : []),
  ];

  return (
    <div className={styles.page}>
      <Breadcrumbs items={breadcrumbs} />

      <header className={styles.pageHeader}>
        <p className="dyd-eyebrow dyd-muted">
          {mode === 'collection' ? 'Collection' : 'Shop'}
        </p>
        <h1 className={styles.pageTitle}>{heading}</h1>
        <p className={styles.pageLead}>{description}</p>
      </header>

      <div className={styles.shopLayout}>
        <aside className={styles.sidebar} aria-label="Filters">
          <ProductFilters {...filterPanelProps} />
        </aside>

        <div>
          <div className={styles.toolbar}>
            <div className={styles.toolbarLeft}>
              <Button
                variant="ghost"
                size="sm"
                onClick={openFilters}
                className={styles.filterTrigger}
              >
                <Icon name="filter" size={15} />
                Filters
              </Button>
              <span className={styles.resultCount} aria-live="polite">
                {isLoading
                  ? 'Loading pieces…'
                  : `${meta?.total ?? products.length} ${(meta?.total ?? products.length) === 1 ? 'piece' : 'pieces'}`}
              </span>
            </div>
            <SortSelect
              value={filters.sort}
              onChange={(sort) => updateParams({ sort })}
              className={styles.sortField}
            />
          </div>

          {activeChips.length ? (
            <div className={styles.activeFilters}>
              {activeChips.map((chip) => (
                <Pill
                  key={`${chip.key}-${chip.value}`}
                  onRemove={chip.onRemove}
                  removeLabel={`Remove filter ${chip.label}`}
                >
                  {chip.label}
                </Pill>
              ))}
              <Button variant="link" onClick={clearAll}>
                Clear all
              </Button>
            </div>
          ) : null}

          {isError ? (
            <ErrorState
              title="We could not load the collection"
              error={error}
              onRetry={refetch}
            />
          ) : (
            <ProductGrid
              products={products}
              loading={isLoading}
              skeletonCount={PAGE_SIZE / 2}
              emptyState={
                <EmptyState
                  icon="search"
                  title="Nothing matches those filters"
                  description="Try loosening a filter — our runs are short, so some sizes and colours sell through quickly."
                  actions={
                    <>
                      <Button onClick={clearAll}>Clear filters</Button>
                      <Button to="/shop" variant="secondary">
                        Browse everything
                      </Button>
                    </>
                  }
                />
              }
            />
          )}

          {meta?.pages > 1 ? (
            <div className={styles.loadMore}>
              <Pagination
                page={meta.page}
                pages={meta.pages}
                onChange={(page) => {
                  updateParams({ page }, { resetPage: false });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          ) : null}

          {isFetching && !isLoading ? (
            <p className="dyd-visually-hidden" aria-live="polite">
              Updating results
            </p>
          ) : null}
        </div>
      </div>

      <ProductFiltersDrawer {...filterPanelProps} />
    </div>
  );
}
