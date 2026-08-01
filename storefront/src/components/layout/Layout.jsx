import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import AnnouncementBar from './AnnouncementBar';
import Header from './Header';
import Footer from './Footer';
import CartDrawer from '@/components/cart/CartDrawer';
import SearchOverlay from '@/components/search/SearchOverlay';
import Spinner from '@/components/ui/Spinner';
import { useStoreSettings } from '@/lib/queries';
import { FALLBACK_SETTINGS } from '@/lib/fallbackContent';
import styles from './layout.module.css';

export default function Layout() {
  const { data } = useStoreSettings();
  const settings = { ...FALLBACK_SETTINGS, ...(data || {}) };

  return (
    <div className={styles.shell}>
      <a className="dyd-skip-link" href="#main-content">
        Skip to content
      </a>
      <AnnouncementBar announcement={settings.announcementBar} />
      <Header />
      <main className={styles.main} id="main-content" tabIndex={-1}>
        <Suspense fallback={<Spinner center size="lg" label="Loading page" />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <CartDrawer />
      <SearchOverlay />
    </div>
  );
}
