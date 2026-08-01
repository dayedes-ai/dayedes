import { Link } from 'react-router-dom';
import cn from '@/lib/cn';
import { colorToHex } from '@/lib/constants';
import Badge from '@/components/ui/Badge';
import Icon from '@/components/ui/Icon';
import PriceDisplay from '@/components/ui/PriceDisplay';
import Skeleton from '@/components/ui/Skeleton';
import { useWishlist } from '@/context/WishlistContext';
import styles from './product.module.css';

function colourValues(product) {
  const option = (product.options || []).find((opt) => /colou?r/i.test(opt.name));
  return option?.values ?? [];
}

function isSoldOut(product) {
  if (!product.variants?.length) return false;
  return product.variants.every((variant) => variant.inventoryQuantity <= 0 && !variant.allowBackorder);
}

export default function ProductCard({ product, priority = false, className }) {
  const { has, toggle } = useWishlist();
  if (!product) return null;

  const saved = has(product.id);
  const soldOut = isSoldOut(product);
  const colours = colourValues(product);
  const primaryImage = product.thumbnail || product.images?.[0]?.url;
  const hoverImage = product.images?.[1]?.url;
  const discounted =
    product.compareAtPrice && product.priceRange?.min && product.compareAtPrice > product.priceRange.min;

  return (
    <article className={cn(styles.card, className)}>
      <div className={styles.badges}>
        {product.isNewArrival ? <Badge tone="accent">New</Badge> : null}
        {discounted ? <Badge tone="danger">Sale</Badge> : null}
        {product.tags?.includes('limited') ? <Badge tone="outline">Limited run</Badge> : null}
      </div>

      <button
        type="button"
        className={cn(styles.wishBtn, saved && styles.wishBtnActive)}
        onClick={() => toggle(product)}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
      >
        <Icon name="heart" size={16} />
      </button>

      <Link to={`/product/${product.slug}`} className={styles.media} tabIndex={-1} aria-hidden="true">
        {primaryImage ? (
          <>
            <img
              src={primaryImage}
              alt=""
              className={styles.mediaImg}
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
            />
            {hoverImage ? (
              <img
                src={hoverImage}
                alt=""
                className={cn(styles.mediaImg, styles.mediaAlt)}
                loading="lazy"
                decoding="async"
              />
            ) : null}
          </>
        ) : (
          <span className={styles.placeholder}>Dayedes</span>
        )}
        {soldOut ? <span className={styles.soldOut}>Sold out</span> : null}
      </Link>

      <div className={styles.info}>
        <h3>
          <Link to={`/product/${product.slug}`} className={styles.title}>
            {product.title}
          </Link>
        </h3>
        {product.subtitle ? <p className={styles.subtitle}>{product.subtitle}</p> : null}
        <PriceDisplay
          range={product.priceRange}
          compareAtPrice={product.compareAtPrice}
          size="sm"
          showDiscount={false}
        />
        {colours.length ? (
          <div className={styles.swatchRow} aria-label={`Available in ${colours.join(', ')}`}>
            {colours.slice(0, 5).map((colour) => (
              <span
                key={colour}
                className={styles.swatchDot}
                style={{ background: colorToHex(colour) }}
                title={colour}
              />
            ))}
            {colours.length > 5 ? <span className={styles.swatchMore}>+{colours.length - 5}</span> : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className={styles.cardSkeleton}>
      <Skeleton className={styles.cardSkeletonMedia} height="100%" />
      <Skeleton width="70%" height={14} />
      <Skeleton width="40%" height={14} />
    </div>
  );
}
