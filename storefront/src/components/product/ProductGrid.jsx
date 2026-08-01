import cn from '@/lib/cn';
import ProductCard, { ProductCardSkeleton } from './ProductCard';
import styles from './product.module.css';

/** variant: 'grid' | 'compact' | 'rail' */
export default function ProductGrid({
  products = [],
  loading = false,
  skeletonCount = 8,
  variant = 'grid',
  className,
  emptyState = null,
}) {
  const layout =
    variant === 'rail' ? styles.rail : cn(styles.grid, variant === 'compact' && styles.gridCompact);

  if (loading) {
    return (
      <div className={cn(layout, className)} aria-busy="true" aria-live="polite">
        {Array.from({ length: skeletonCount }).map((_, index) => (
          <ProductCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (!products.length) return emptyState;

  return (
    <div className={cn(layout, className)}>
      {products.map((product, index) => (
        <ProductCard key={product.id || product.slug} product={product} priority={index < 4} />
      ))}
    </div>
  );
}
