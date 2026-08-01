import cn from '@/lib/cn';
import { formatINR, formatPriceRange, discountPercent } from '@/lib/money';
import styles from './ui.module.css';

/**
 * Renders a price, an optional struck-through compare-at price and the saving.
 * Pass either `amount` (paise) or `range` ({ min, max }).
 */
export default function PriceDisplay({
  amount,
  range,
  compareAtPrice,
  size = 'md',
  showDiscount = true,
  className,
}) {
  const now = range ? formatPriceRange(range) : formatINR(amount);
  const base = range ? range.min : amount;
  const off = discountPercent(base, compareAtPrice);

  return (
    <span
      className={cn(styles.price, size === 'lg' && styles.priceLg, size === 'sm' && styles.priceSm, className)}
    >
      <span className={styles.priceNow}>{now}</span>
      {off > 0 ? (
        <>
          <span className={styles.priceWas}>
            <span className="dyd-visually-hidden">Recommended retail price </span>
            {formatINR(compareAtPrice)}
          </span>
          {showDiscount ? <span className={styles.priceOff}>{off}% off</span> : null}
        </>
      ) : null}
    </span>
  );
}
