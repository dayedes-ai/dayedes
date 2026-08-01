import Button from '@/components/ui/Button';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

export default function NotFound() {
  useSeo({ title: 'Page not found', noIndex: true });

  return (
    <div className={styles.page}>
      <div className={styles.notFound}>
        <p className={styles.notFoundCode} aria-hidden="true">
          404
        </p>
        <h1 className={styles.pageTitle}>This page has been taken in</h1>
        <p className={styles.pageLead}>
          The address you followed does not exist, or the piece it pointed to has sold through.
          Our runs are short — things do move on.
        </p>
        <div className={styles.orderActions} style={{ justifyContent: 'center' }}>
          <Button to="/shop">Browse the collection</Button>
          <Button to="/" variant="secondary">
            Back to home
          </Button>
          <Button to="/contact" variant="ghost">
            Ask the client team
          </Button>
        </div>
      </div>
    </div>
  );
}
