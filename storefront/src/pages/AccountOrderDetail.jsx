import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AccountShell from '@/components/account/AccountShell';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import ErrorState from '@/components/ui/ErrorState';
import Icon from '@/components/ui/Icon';
import Skeleton from '@/components/ui/Skeleton';
import cn from '@/lib/cn';
import { useCancelOrder, useOrder } from '@/lib/queries';
import { formatINR } from '@/lib/money';
import {
  FULFILLMENT_STATUS_LABELS,
  ORDER_STATUS_FLOW,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONE,
  PAYMENT_STATUS_LABELS,
} from '@/lib/constants';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

function formatDate(value) {
  if (!value) return null;
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusTimeline({ order }) {
  const cancelled = order.status === 'cancelled' || order.status === 'refunded';
  const currentIndex = ORDER_STATUS_FLOW.indexOf(order.status);

  const entries = order.timeline?.length
    ? order.timeline.map((entry) => ({
        title: entry.message || ORDER_STATUS_LABELS[entry.type] || entry.type,
        meta: formatDate(entry.at),
        done: true,
      }))
    : ORDER_STATUS_FLOW.map((status, index) => ({
        title: ORDER_STATUS_LABELS[status],
        meta: index === 0 ? formatDate(order.placedAt || order.createdAt) : null,
        done: !cancelled && index <= currentIndex,
      }));

  return (
    <ol className={styles.timeline}>
      {entries.map((entry, index) => (
        <li className={styles.timelineItem} key={`${entry.title}-${index}`}>
          <span className={cn(styles.timelineDot, entry.done && styles.timelineDotDone)}>
            {entry.done ? <Icon name="check" size={12} strokeWidth={2} /> : null}
          </span>
          <span>
            <span className={styles.timelineTitle}>{entry.title}</span>
            {entry.meta ? <span className={styles.timelineMeta}>{entry.meta}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function AccountOrderDetail() {
  const { id } = useParams();
  const { data: order, isLoading, isError, error, refetch } = useOrder(id);
  const cancelOrder = useCancelOrder();

  useSeo({ title: order ? `Order ${order.orderNumber}` : 'Order', noIndex: true });

  const canCancel = order && ['pending', 'confirmed'].includes(order.status);

  async function onCancel() {
    try {
      await cancelOrder.mutateAsync(id);
      toast.success('Your order has been cancelled.');
    } catch (cancelError) {
      toast.error(cancelError?.message || 'We could not cancel this order. Please write to us.');
    }
  }

  if (isLoading) {
    return (
      <AccountShell title="Order" breadcrumb="Order">
        <Skeleton height={280} />
      </AccountShell>
    );
  }

  if (isError || !order) {
    return (
      <AccountShell title="Order" breadcrumb="Order">
        <ErrorState
          title="We could not find that order"
          error={error}
          onRetry={error?.status === 404 ? undefined : refetch}
        />
        <div style={{ marginTop: 'var(--space-5)' }}>
          <Button to="/account/orders" variant="secondary">
            Back to orders
          </Button>
        </div>
      </AccountShell>
    );
  }

  return (
    <AccountShell
      title={order.orderNumber}
      lead={`Placed ${formatDate(order.placedAt || order.createdAt)}`}
      breadcrumb={order.orderNumber}
      actions={
        <>
          <Button to="/account/orders" variant="ghost" size="sm">
            ← All orders
          </Button>
          {canCancel ? (
            <Button variant="secondary" size="sm" onClick={onCancel} loading={cancelOrder.isPending}>
              Cancel order
            </Button>
          ) : null}
          <Button to="/contact" variant="ghost" size="sm">
            Ask about this order
          </Button>
        </>
      }
    >
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Status</h2>
          <Badge tone={ORDER_STATUS_TONE[order.status] || 'neutral'}>
            {ORDER_STATUS_LABELS[order.status] || order.status}
          </Badge>
        </div>
        <StatusTimeline order={order} />
        {order.trackingNumber ? (
          <p className="dyd-small" style={{ marginTop: 'var(--space-4)' }}>
            {order.carrier ? `${order.carrier} · ` : ''}Tracking {order.trackingNumber}
            {order.trackingUrl ? (
              <>
                {' — '}
                <a href={order.trackingUrl} target="_blank" rel="noreferrer noopener" style={{ textDecoration: 'underline' }}>
                  track your parcel
                </a>
              </>
            ) : null}
          </p>
        ) : null}
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Pieces</h2>
        </div>
        {(order.items ?? []).map((item) => (
          <div className={styles.itemRow} key={`${item.variantId}-${item.sku}`}>
            <div className={styles.itemMedia}>
              {item.thumbnail ? <img src={item.thumbnail} alt="" loading="lazy" /> : null}
            </div>
            <div>
              <p className={styles.itemTitle}>{item.title}</p>
              <p className={styles.itemMeta}>
                {item.variantTitle ? `${item.variantTitle} · ` : ''}
                {item.sku ? `${item.sku} · ` : ''}Qty {item.quantity}
              </p>
            </div>
            <span className={styles.itemPrice}>{formatINR(item.lineTotal)}</span>
          </div>
        ))}

        <div style={{ marginTop: 'var(--space-5)' }}>
          <div className={styles.itemRow} style={{ gridTemplateColumns: '1fr auto', border: 'none' }}>
            <span className="dyd-small dyd-muted">Subtotal</span>
            <span className={styles.itemPrice}>{formatINR(order.subtotal)}</span>
          </div>
          {order.discountTotal > 0 ? (
            <div className={styles.itemRow} style={{ gridTemplateColumns: '1fr auto', border: 'none' }}>
              <span className="dyd-small dyd-muted">Discount</span>
              <span className={styles.itemPrice}>−{formatINR(order.discountTotal)}</span>
            </div>
          ) : null}
          <div className={styles.itemRow} style={{ gridTemplateColumns: '1fr auto', border: 'none' }}>
            <span className="dyd-small dyd-muted">Shipping</span>
            <span className={styles.itemPrice}>
              {order.shippingTotal > 0 ? formatINR(order.shippingTotal) : 'Complimentary'}
            </span>
          </div>
          <div className={styles.itemRow} style={{ gridTemplateColumns: '1fr auto', border: 'none' }}>
            <span className="dyd-small dyd-muted">GST</span>
            <span className={styles.itemPrice}>{formatINR(order.taxTotal)}</span>
          </div>
          <div className={styles.cartFooterRow}>
            <strong>Total</strong>
            <strong>{formatINR(order.total)}</strong>
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Delivery & payment</h2>
        </div>
        <div className={styles.definitionGrid}>
          <div>
            <p className={styles.definitionLabel}>Shipping address</p>
            <address className={styles.infoCardBody}>
              {[
                `${order.shippingAddress?.firstName ?? ''} ${order.shippingAddress?.lastName ?? ''}`.trim(),
                order.shippingAddress?.line1,
                order.shippingAddress?.line2,
                `${order.shippingAddress?.city ?? ''} ${order.shippingAddress?.postalCode ?? ''}`.trim(),
                order.shippingAddress?.state,
                order.shippingAddress?.phone,
              ]
                .filter(Boolean)
                .map((line) => (
                  <span key={line}>
                    {line}
                    <br />
                  </span>
                ))}
            </address>
          </div>
          <div>
            <p className={styles.definitionLabel}>Payment</p>
            <p className={styles.definitionValue}>
              {order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Card / UPI'}
              <br />
              {PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus}
            </p>
            <p className={styles.definitionLabel} style={{ marginTop: 'var(--space-4)' }}>
              Fulfilment
            </p>
            <p className={styles.definitionValue}>
              {FULFILLMENT_STATUS_LABELS[order.fulfillmentStatus] || order.fulfillmentStatus}
              {order.shippingMethod?.name ? ` · ${order.shippingMethod.name}` : ''}
            </p>
          </div>
        </div>
        {order.notes ? (
          <>
            <p className={styles.definitionLabel} style={{ marginTop: 'var(--space-5)' }}>
              Delivery notes
            </p>
            <p className={styles.definitionValue}>{order.notes}</p>
          </>
        ) : null}
      </section>
    </AccountShell>
  );
}
