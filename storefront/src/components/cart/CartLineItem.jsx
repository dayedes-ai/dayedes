import { Link } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import QuantityStepper from '@/components/ui/QuantityStepper';
import { formatINR } from '@/lib/money';
import { useCartState } from '@/context/CartContext';
import styles from './cart.module.css';

export default function CartLineItem({ item, compact = false }) {
  const { updateItem, removeItem, isMutating } = useCartState();
  const max = item.inventoryQuantity && item.inventoryQuantity > 0 ? item.inventoryQuantity : 99;
  const atCeiling = item.inventoryQuantity > 0 && item.quantity >= item.inventoryQuantity;

  return (
    <article className={styles.line}>
      <Link to={`/product/${item.slug}`} className={styles.lineMedia} aria-hidden="true" tabIndex={-1}>
        {item.thumbnail ? (
          <img src={item.thumbnail} alt="" loading="lazy" decoding="async" />
        ) : (
          <span className={styles.linePlaceholder}>Dayedes</span>
        )}
      </Link>

      <div className={styles.lineBody}>
        <div className={styles.lineTop}>
          <div>
            <Link to={`/product/${item.slug}`} className={styles.lineTitle}>
              {item.title}
            </Link>
            {item.variantTitle ? <p className={styles.lineVariant}>{item.variantTitle}</p> : null}
            <p className={styles.lineVariant}>{formatINR(item.unitPrice)} each</p>
          </div>
          <span className={styles.lineTotal}>{formatINR(item.lineTotal)}</span>
        </div>

        <div className={styles.lineFooter}>
          <QuantityStepper
            value={item.quantity}
            min={1}
            max={max}
            size={compact ? 'sm' : 'md'}
            disabled={isMutating}
            label={`Quantity for ${item.title}`}
            onChange={(quantity) => updateItem(item.id, quantity)}
          />
          <button
            type="button"
            className={styles.lineRemove}
            onClick={() => removeItem(item.id)}
            disabled={isMutating}
          >
            <Icon name="trash" size={14} />
            Remove
          </button>
        </div>

        {atCeiling ? (
          <p className={styles.lineWarn} aria-live="polite">
            {item.inventoryQuantity === 1
              ? 'Last one — this is all we have.'
              : `Only ${item.inventoryQuantity} available in this size.`}
          </p>
        ) : null}
      </div>
    </article>
  );
}
