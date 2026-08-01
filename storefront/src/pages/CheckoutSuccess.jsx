import { Link, useLocation, useParams } from 'react-router-dom';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Spinner from '@/components/ui/Spinner';
import { useAuth } from '@/context/AuthContext';
import { useTrackOrder } from '@/lib/queries';
import { formatINR } from '@/lib/money';
import { PAYMENT_STATUS_LABELS } from '@/lib/constants';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

function formatAddress(address) {
  if (!address) return null;
  return [
    `${address.firstName ?? ''} ${address.lastName ?? ''}`.trim(),
    address.line1,
    address.line2,
    `${address.city ?? ''} ${address.postalCode ?? ''}`.trim(),
    address.state,
    address.country === 'IN' ? 'India' : address.country,
    address.phone,
  ].filter(Boolean);
}

export default function CheckoutSuccess() {
  const { orderNumber } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const stateOrder = location.state?.order ?? null;

  const { data: fetchedOrder, isLoading } = useTrackOrder(
    stateOrder ? undefined : orderNumber,
    user?.email,
    { enabled: !stateOrder && Boolean(orderNumber) },
  );

  const order = stateOrder ?? fetchedOrder ?? null;

  useSeo({ title: `Order ${orderNumber} confirmed`, noIndex: true });

  if (!order && isLoading) return <Spinner center size="lg" label="Loading your order" />;

  const address = formatAddress(order?.shippingAddress);

  return (
    <div className={`${styles.page} ${styles.pad} ${styles.padBottom}`}>
      <div className={styles.confirmation}>
        <div className={styles.confirmationHead}>
          <Badge tone="success">
            <Icon name="check" size={13} strokeWidth={2} />
            Order confirmed
          </Badge>
          <h1 className={styles.pageTitle}>Thank you — your order is with the atelier</h1>
          <p className={styles.pageLead}>
            We have emailed a confirmation{order?.email ? ` to ${order.email}` : ''}. Your pieces are
            being checked, pressed and wrapped by hand; you will receive tracking as soon as the parcel
            leaves us.
          </p>
          <p className={styles.confirmationNumber}>{order?.orderNumber || orderNumber}</p>
          <div className={styles.orderActions}>
            <Button to="/shop">Continue shopping</Button>
            {order?.id ? (
              <Button to={`/account/orders/${order.id}`} variant="secondary">
                View order details
              </Button>
            ) : (
              <Button to="/account/orders" variant="secondary">
                View your orders
              </Button>
            )}
          </div>
        </div>

        <div className={styles.confirmationGrid}>
          <div className={styles.infoCard}>
            <p className={styles.infoCardTitle}>Delivering to</p>
            <address className={styles.infoCardBody}>
              {address?.length
                ? address.map((line) => (
                    <span key={line}>
                      {line}
                      <br />
                    </span>
                  ))
                : 'Confirmed by email'}
            </address>
          </div>

          <div className={styles.infoCard}>
            <p className={styles.infoCardTitle}>Payment</p>
            <p className={styles.infoCardBody}>
              {order?.paymentMethod === 'cod' ? 'Cash on delivery' : 'Card / UPI'}
              <br />
              {PAYMENT_STATUS_LABELS[order?.paymentStatus] || 'Payable on delivery'}
              {order?.total != null ? (
                <>
                  <br />
                  <strong>{formatINR(order.total)}</strong>
                </>
              ) : null}
            </p>
          </div>

          <div className={styles.infoCard}>
            <p className={styles.infoCardTitle}>What happens next</p>
            <p className={styles.infoCardBody}>
              1. We pack your order within two business days.
              <br />
              2. Tracking arrives by email.
              <br />
              3. Metro delivery 2–4 days, elsewhere 4–7.
            </p>
          </div>
        </div>

        {order?.items?.length ? (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>Your pieces</h2>
            </div>
            {order.items.map((item) => (
              <div className={styles.itemRow} key={`${item.variantId}-${item.sku}`}>
                <div className={styles.itemMedia}>
                  {item.thumbnail ? <img src={item.thumbnail} alt="" loading="lazy" /> : null}
                </div>
                <div>
                  <p className={styles.itemTitle}>{item.title}</p>
                  <p className={styles.itemMeta}>
                    {item.variantTitle ? `${item.variantTitle} · ` : ''}Qty {item.quantity}
                  </p>
                </div>
                <span className={styles.itemPrice}>{formatINR(item.lineTotal)}</span>
              </div>
            ))}
            <div className={styles.cartFooterRow}>
              <span className="dyd-small dyd-muted">Total including GST</span>
              <strong>{formatINR(order.total ?? 0)}</strong>
            </div>
          </div>
        ) : null}

        <p className="dyd-small dyd-muted">
          Questions about this order? Write to{' '}
          <a href="mailto:clients@dayedes.com" style={{ textDecoration: 'underline' }}>
            clients@dayedes.com
          </a>{' '}
          quoting {order?.orderNumber || orderNumber}, or read our{' '}
          <Link to="/shipping-info" style={{ textDecoration: 'underline' }}>
            delivery and returns policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
