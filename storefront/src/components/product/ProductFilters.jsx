import { useEffect, useState } from 'react';
import cn from '@/lib/cn';
import { colorToHex } from '@/lib/constants';
import Button from '@/components/ui/Button';
import Checkbox from '@/components/ui/Checkbox';
import Drawer from '@/components/ui/Drawer';
import Skeleton from '@/components/ui/Skeleton';
import { useUI } from '@/context/UIContext';
import styles from './product.module.css';

function toList(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : String(value).split(',').filter(Boolean);
}

function toggleValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function FilterGroup({ heading, children }) {
  return (
    <div className={styles.filterGroup}>
      <h3 className={styles.filterHeading}>{heading}</h3>
      {children}
    </div>
  );
}

/**
 * Facet sidebar driven by `meta.facets`.
 * `value` holds the current URL-synced filter state; `onChange` receives a patch.
 */
export default function ProductFilters({
  facets,
  value = {},
  onChange,
  onClear,
  loading = false,
  hideCategories = false,
  className,
}) {
  const categories = facets?.categories ?? [];
  const sizes = facets?.sizes ?? [];
  const colors = facets?.colors ?? [];
  const tags = facets?.tags ?? [];
  const priceRange = facets?.priceRange;

  const selectedSizes = toList(value.size);
  const selectedColors = toList(value.color);
  const selectedTags = toList(value.tags);

  const [minPrice, setMinPrice] = useState(value.minPrice ? String(Math.round(value.minPrice / 100)) : '');
  const [maxPrice, setMaxPrice] = useState(value.maxPrice ? String(Math.round(value.maxPrice / 100)) : '');

  useEffect(() => {
    setMinPrice(value.minPrice ? String(Math.round(value.minPrice / 100)) : '');
    setMaxPrice(value.maxPrice ? String(Math.round(value.maxPrice / 100)) : '');
  }, [value.minPrice, value.maxPrice]);

  function commitPrice() {
    onChange?.({
      minPrice: minPrice ? Math.round(Number(minPrice) * 100) : undefined,
      maxPrice: maxPrice ? Math.round(Number(maxPrice) * 100) : undefined,
    });
  }

  if (loading) {
    return (
      <div className={cn(styles.filters, className)}>
        {[0, 1, 2].map((group) => (
          <div className={styles.filterGroup} key={group}>
            <Skeleton width="40%" height={12} style={{ marginBottom: 'var(--space-4)' }} />
            <Skeleton width="100%" height={12} style={{ marginBottom: 'var(--space-3)' }} />
            <Skeleton width="80%" height={12} style={{ marginBottom: 'var(--space-3)' }} />
            <Skeleton width="60%" height={12} />
          </div>
        ))}
      </div>
    );
  }

  const hasFacets = categories.length || sizes.length || colors.length || tags.length || priceRange;
  if (!hasFacets) {
    return (
      <p className="dyd-small dyd-muted" role="status">
        Filters appear once the collection loads.
      </p>
    );
  }

  return (
    <div className={cn(styles.filters, className)}>
      {!hideCategories && categories.length ? (
        <FilterGroup heading="Category">
          <div className={styles.filterList}>
            {categories.map((facet) => (
              <Checkbox
                key={facet.value}
                label={
                  <>
                    {facet.label}
                    {facet.count != null ? <span className={styles.filterCount}>({facet.count})</span> : null}
                  </>
                }
                checked={value.category === facet.value}
                onChange={() =>
                  onChange?.({ category: value.category === facet.value ? undefined : facet.value })
                }
              />
            ))}
          </div>
        </FilterGroup>
      ) : null}

      {sizes.length ? (
        <FilterGroup heading="Size">
          <div className={styles.chipRow}>
            {sizes.map((facet) => {
              const active = selectedSizes.includes(facet.value);
              return (
                <button
                  key={facet.value}
                  type="button"
                  aria-pressed={active}
                  className={cn(styles.sizeChip, active && styles.sizeChipActive)}
                  onClick={() => onChange?.({ size: toggleValue(selectedSizes, facet.value) })}
                >
                  {facet.label || facet.value}
                </button>
              );
            })}
          </div>
        </FilterGroup>
      ) : null}

      {colors.length ? (
        <FilterGroup heading="Colour">
          <div className={styles.colorRow}>
            {colors.map((facet) => {
              const active = selectedColors.includes(facet.value);
              return (
                <button
                  key={facet.value}
                  type="button"
                  aria-pressed={active}
                  className={cn(styles.colorChip, active && styles.colorChipActive)}
                  onClick={() => onChange?.({ color: toggleValue(selectedColors, facet.value) })}
                >
                  <span className={styles.colorSwatch} style={{ background: colorToHex(facet.value) }} />
                  {facet.label || facet.value}
                  {facet.count != null ? <span className={styles.filterCount}>({facet.count})</span> : null}
                </button>
              );
            })}
          </div>
        </FilterGroup>
      ) : null}

      {priceRange ? (
        <FilterGroup heading="Price">
          <div className={styles.priceInputs}>
            <label className="dyd-visually-hidden" htmlFor="filter-min-price">
              Minimum price in rupees
            </label>
            <input
              id="filter-min-price"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder={priceRange.min != null ? String(Math.round(priceRange.min / 100)) : 'Min'}
              value={minPrice}
              onChange={(event) => setMinPrice(event.target.value)}
              onBlur={commitPrice}
              onKeyDown={(event) => event.key === 'Enter' && commitPrice()}
            />
            <span aria-hidden="true">—</span>
            <label className="dyd-visually-hidden" htmlFor="filter-max-price">
              Maximum price in rupees
            </label>
            <input
              id="filter-max-price"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder={priceRange.max != null ? String(Math.round(priceRange.max / 100)) : 'Max'}
              value={maxPrice}
              onChange={(event) => setMaxPrice(event.target.value)}
              onBlur={commitPrice}
              onKeyDown={(event) => event.key === 'Enter' && commitPrice()}
            />
          </div>
          <p className={styles.priceHint}>Prices in rupees. Press Enter to apply.</p>
        </FilterGroup>
      ) : null}

      {tags.length ? (
        <FilterGroup heading="Edit">
          <div className={styles.chipRow}>
            {tags.map((facet) => {
              const active = selectedTags.includes(facet.value);
              return (
                <button
                  key={facet.value}
                  type="button"
                  aria-pressed={active}
                  className={cn(styles.sizeChip, active && styles.sizeChipActive)}
                  onClick={() => onChange?.({ tags: toggleValue(selectedTags, facet.value) })}
                >
                  {facet.label || facet.value}
                </button>
              );
            })}
          </div>
        </FilterGroup>
      ) : null}

      {onClear ? (
        <Button variant="ghost" onClick={onClear} fullWidth>
          Clear all filters
        </Button>
      ) : null}
    </div>
  );
}

/** Mobile presentation of the same panel, wired to UIContext. */
export function ProductFiltersDrawer(props) {
  const { filtersOpen, closeFilters } = useUI();
  return (
    <Drawer open={filtersOpen} onClose={closeFilters} title="Filters" side="left">
      <div style={{ padding: 'var(--space-5)' }}>
        <ProductFilters {...props} />
        <div style={{ marginTop: 'var(--space-5)' }}>
          <Button fullWidth onClick={closeFilters}>
            Show results
          </Button>
        </div>
      </div>
    </Drawer>
  );
}
