import cn from '@/lib/cn';
import Icon from '@/components/ui/Icon';
import Tooltip from '@/components/ui/Tooltip';
import { formatINR } from '@/lib/money';
import { useStoreSettings } from '@/lib/queries';
import { FALLBACK_SETTINGS } from '@/lib/fallbackContent';
import styles from './cart.module.css';

function FreeShippingProgress({ subtotal, threshold }) {
  if (!threshold) return null;
  const remaining = Math.max(0, threshold - subtotal);
  const percent = Math.min(100, Math.round((subtotal / threshold) * 100));

  return (
    <div className={styles.progressWrap}>
      <p className={cn(styles.progressText, remaining === 0 && styles.progressDone)} aria-live="polite">
        <Icon name="truck" size={16} />
        {remaining === 0
          ? 'Complimentary shipping unlocked'
          : `${formatINR(remaining)} away from complimentary shipping`}
      </p>
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progress towards free shipping"
      >
        <div className={styles.progressBar} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export default function OrderSummary({
  cart,
  title = 'Order summary',
  showProgress = true,
  showItems = false,
  children,
  className,
}) {
  const { data } = useStoreSettings();
  const settings = { ...FALLBACK_SETTINGS, ...(data || {}) };
  if (!cart) return null;

  const shippingKnown = cart.shippingMethod || cart.shippingTotal > 0;

  return (
    <aside className={cn(styles.summary, className)} aria-label={title}>
      <h2 className={styles.summaryTitle}>{title}</h2>

      {showProgress ? (
        <FreeShippingProgress subtotal={cart.subtotal ?? 0} threshold={settings.freeShippingThreshold} />
      ) : null}

      {showItems && cart.items?.length ? (
        <div className={styles.summaryItems}>
          {cart.items.map((item) => (
            <div className={styles.summaryItem} key={item.id}>
              <div className={styles.summaryItemMedia}>
                {item.thumbnail ? <img src={item.thumbnail} alt="" loading="lazy" /> : null}
              </div>
              <div>
                <div>{item.title}</div>
                <div className={styles.summaryItemMeta}>
                  {item.variantTitle ? `${item.variantTitle} · ` : ''}Qty {item.quantity}
                </div>
              </div>
              <span className={styles.summaryValue}>{formatINR(item.lineTotal)}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className={styles.summaryRow}>
        <span>Subtotal</span>
        <span className={styles.summaryValue}>{formatINR(cart.subtotal ?? 0)}</span>
      </div>

      {cart.discountTotal > 0 ? (
        <div className={cn(styles.summaryRow, styles.summaryDiscount)}>
          <span>Discount{cart.discount?.code ? ` (${cart.discount.code})` : ''}</span>
          <span className={styles.summaryValue}>−{formatINR(cart.discountTotal)}</span>
        </div>
      ) : null}

      <div className={styles.summaryRow}>
        <span>Shipping</span>
        <span className={styles.summaryValue}>
          {shippingKnown
            ? cart.shippingTotal > 0
              ? formatINR(cart.shippingTotal)
              : 'Complimentary'
            : 'Calculated at checkout'}
        </span>
      </div>

      <div className={styles.summaryRow}>
        <Tooltip label="GST is included in every price shown">
          <span>GST ({settings.taxRatePercent ?? 18}%)</span>
        </Tooltip>
        <span className={styles.summaryValue}>{formatINR(cart.taxTotal ?? 0)}</span>
      </div>

      <hr className={styles.summaryDivider} />

      <div className={styles.summaryTotal}>
        <span>Total</span>
        <span className={styles.summaryValue}>{formatINR(cart.total ?? 0)}</span>
      </div>
      <p className={styles.summaryTax}>Inclusive of all taxes. Duties are not applicable within India.</p>

      {children ? <div style={{ marginTop: 'var(--space-5)' }}>{children}</div> : null}
    </aside>
  );
}
