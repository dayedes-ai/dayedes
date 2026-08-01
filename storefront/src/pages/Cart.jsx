import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Skeleton from '@/components/ui/Skeleton';
import CartLineItem from '@/components/cart/CartLineItem';
import DiscountForm from '@/components/cart/DiscountForm';
import OrderSummary from '@/components/cart/OrderSummary';
import { useCartState } from '@/context/CartContext';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

export default function Cart() {
  useSeo({ title: 'Your bag', description: 'Review the pieces in your Dayedes bag.', noIndex: true });
  const { cart, items, isLoading, isError, error, refetch, clear, isMutating } = useCartState();

  return (
    <div className={styles.page}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Your bag' }]} />

      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Your bag</h1>
        <p className={styles.pageLead}>
          {items.length
            ? `${cart.itemCount} ${cart.itemCount === 1 ? 'piece' : 'pieces'} held for you. Nothing is reserved until checkout is complete.`
            : 'Pieces you add will appear here.'}
        </p>
      </header>

      {isLoading ? (
        <div className={styles.cartLayout}>
          <div className={styles.cartLines}>
            {[0, 1, 2].map((row) => (
              <div key={row} style={{ padding: 'var(--space-5)' }}>
                <Skeleton height={110} />
              </div>
            ))}
          </div>
          <Skeleton height={320} />
        </div>
      ) : isError ? (
        <ErrorState title="We could not load your bag" error={error} onRetry={refetch} />
      ) : !items.length ? (
        <EmptyState
          icon="bag"
          title="Your bag is empty"
          description="The collection is short and restocked rarely — start with the pieces we are wearing now."
          actions={
            <>
              <Button to="/shop">Continue shopping</Button>
              <Button to="/wishlist" variant="secondary">
                View your wishlist
              </Button>
            </>
          }
        />
      ) : (
        <div className={`${styles.cartLayout} ${styles.padBottom}`}>
          <div>
            <div className={styles.cartLines}>
              {items.map((item) => (
                <CartLineItem key={item.id} item={item} />
              ))}
            </div>
            <div className={styles.cartFooterRow}>
              <Button to="/shop" variant="link">
                ← Continue shopping
              </Button>
              <Button variant="link" onClick={clear} disabled={isMutating}>
                Empty bag
              </Button>
            </div>
          </div>

          <div className={styles.cartAside}>
            <div className={styles.card} style={{ padding: 'var(--space-5)' }}>
              <p className="dyd-eyebrow dyd-muted" style={{ marginBottom: 'var(--space-3)' }}>
                Discount code
              </p>
              <DiscountForm />
            </div>

            <OrderSummary cart={cart}>
              <Button to="/checkout" size="lg" fullWidth>
                Proceed to checkout
              </Button>
              <p className="dyd-small dyd-muted" style={{ marginTop: 'var(--space-3)', textAlign: 'center' }}>
                Cash on delivery available across India
              </p>
            </OrderSummary>
          </div>
        </div>
      )}
    </div>
  );
}
