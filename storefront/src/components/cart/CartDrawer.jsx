import { Link } from 'react-router-dom';
import Button from '@/components/ui/Button';
import Drawer from '@/components/ui/Drawer';
import Icon from '@/components/ui/Icon';
import Spinner from '@/components/ui/Spinner';
import ErrorState from '@/components/ui/ErrorState';
import { formatINR } from '@/lib/money';
import { useStoreSettings } from '@/lib/queries';
import { FALLBACK_SETTINGS } from '@/lib/fallbackContent';
import { useCartState } from '@/context/CartContext';
import { useUI } from '@/context/UIContext';
import { useAuth } from '@/context/AuthContext';
import CartLineItem from './CartLineItem';
import styles from './cart.module.css';

export default function CartDrawer() {
  const { cartOpen, closeCart } = useUI();
  const { isApproved } = useAuth();
  const { cart, items, isLoading, isError, error, refetch } = useCartState();
  const { data } = useStoreSettings();
  const settings = { ...FALLBACK_SETTINGS, ...(data || {}) };

  const threshold = settings.freeShippingThreshold ?? 0;
  const remaining = Math.max(0, threshold - (cart?.subtotal ?? 0));
  const hasItems = isApproved && items.length > 0;

  const footer = hasItems ? (
    <>
      <div className={styles.drawerFooterRow}>
        <span>Subtotal</span>
        <span>{formatINR(cart.subtotal ?? 0)}</span>
      </div>
      <div className={styles.drawerTotal}>
        <span>Total</span>
        <span>{formatINR(cart.total ?? 0)}</span>
      </div>
      <div className={styles.drawerActions}>
        <Button to="/checkout" fullWidth onClick={closeCart}>
          Checkout
        </Button>
        <Button to="/cart" variant="secondary" fullWidth onClick={closeCart}>
          View bag
        </Button>
      </div>
      <p className={styles.drawerNote}>
        Shipping and GST calculated at checkout ·{' '}
        <Link to="/shipping-info" onClick={closeCart} style={{ textDecoration: 'underline' }}>
          Delivery &amp; returns
        </Link>
      </p>
    </>
  ) : null;

  return (
    <Drawer open={cartOpen} onClose={closeCart} title={`Your bag (${cart?.itemCount ?? 0})`} footer={footer}>
      {!isApproved ? (
        <div className={styles.drawerEmpty}>
          <Icon name="bag" size={30} />
          <p className="dyd-muted">Sign in to an approved Dayedes account to start a bag.</p>
          <Button to="/login" onClick={closeCart}>
            Sign in
          </Button>
        </div>
      ) : isLoading ? (
        <Spinner center label="Loading your bag" />
      ) : isError ? (
        <div style={{ padding: 'var(--space-5)' }}>
          <ErrorState title="We could not load your bag" error={error} onRetry={refetch} />
        </div>
      ) : !items.length ? (
        <div className={styles.drawerEmpty}>
          <Icon name="bag" size={30} />
          <h3 className="dyd-h3">Your bag is empty</h3>
          <p className="dyd-muted dyd-small">
            Nothing here yet. The collection is short, considered and restocked rarely.
          </p>
          <Button to="/shop" onClick={closeCart}>
            Continue shopping
          </Button>
        </div>
      ) : (
        <>
          {threshold && remaining > 0 ? (
            <p className={styles.drawerNote} style={{ padding: 'var(--space-4)' }}>
              {formatINR(remaining)} away from complimentary shipping
            </p>
          ) : null}
          {items.map((item) => (
            <CartLineItem key={item.id} item={item} compact />
          ))}
        </>
      )}
    </Drawer>
  );
}
