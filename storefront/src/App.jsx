import { Suspense, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { UIProvider } from '@/context/UIContext';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import Toast from '@/components/ui/Toast';
import Spinner from '@/components/ui/Spinner';
import AppRoutes from '@/routes';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <UIProvider>
        <CartProvider>
          <WishlistProvider>
            <ScrollToTop />
            <Suspense fallback={<Spinner center size="lg" label="Loading Dayedes" />}>
              <AppRoutes />
            </Suspense>
            <Toast />
          </WishlistProvider>
        </CartProvider>
      </UIProvider>
    </AuthProvider>
  );
}
