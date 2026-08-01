import cn from '@/lib/cn';
import Icon from '@/components/ui/Icon';
import styles from './product.module.css';

const LOW_STOCK_THRESHOLD = 5;

/** Inventory messaging for the selected variant. */
export default function StockNotice({ variant, className }) {
  if (!variant) {
    return (
      <p className={cn(styles.stock, className)}>
        <Icon name="info" size={15} />
        Choose your options to see availability
      </p>
    );
  }

  const quantity = variant.inventoryQuantity ?? 0;

  if (quantity <= 0 && !variant.allowBackorder) {
    return (
      <p className={cn(styles.stock, styles.stockOut, className)} aria-live="polite">
        <Icon name="alert" size={15} />
        Sold out — email us to join the waitlist
      </p>
    );
  }

  if (quantity <= 0 && variant.allowBackorder) {
    return (
      <p className={cn(styles.stock, styles.stockLow, className)} aria-live="polite">
        <Icon name="clock" size={15} />
        Made to order — dispatched in 10–14 days
      </p>
    );
  }

  if (quantity <= LOW_STOCK_THRESHOLD) {
    return (
      <p className={cn(styles.stock, styles.stockLow, className)} aria-live="polite">
        <Icon name="alert" size={15} />
        {quantity === 1 ? 'Last one in this size' : `Only ${quantity} left in this size`}
      </p>
    );
  }

  return (
    <p className={cn(styles.stock, styles.stockOk, className)} aria-live="polite">
      <Icon name="check" size={15} />
      In stock — dispatched within 2 business days
    </p>
  );
}
