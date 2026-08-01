import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import ProductGrid from '@/components/product/ProductGrid';
import { useWishlist } from '@/context/WishlistContext';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

export default function Wishlist() {
  useSeo({ title: 'Wishlist', noIndex: true });
  const { items, clear } = useWishlist();

  return (
    <div className={styles.page}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Wishlist' }]} />

      <header className={styles.pageHeader}>
        <div className={styles.wishlistHeader} style={{ width: '100%' }}>
          <div>
            <h1 className={styles.pageTitle}>Your wishlist</h1>
            <p className={styles.pageLead}>
              {items.length
                ? `${items.length} ${items.length === 1 ? 'piece' : 'pieces'} saved for this session.`
                : 'Pieces you save appear here.'}
            </p>
          </div>
          {items.length ? (
            <Button variant="link" onClick={clear}>
              Clear wishlist
            </Button>
          ) : null}
        </div>
      </header>

      <div className={styles.padBottom}>
        <ProductGrid
          products={items}
          emptyState={
            <EmptyState
              icon="heart"
              title="Nothing saved yet"
              description="Tap the heart on any piece to keep it here while you decide. Runs are short — saving is not reserving."
              actions={<Button to="/shop">Browse the collection</Button>}
            />
          }
        />
      </div>
    </div>
  );
}
