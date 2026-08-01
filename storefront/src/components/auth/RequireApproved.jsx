import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Spinner from '@/components/ui/Spinner';
import { useAuth } from '@/context/AuthContext';

/**
 * The storefront gate.
 *   not signed in        → /login?next=<path>
 *   status "pending"     → /register/pending
 *   rejected / suspended → /account-unavailable
 *   approved             → render
 */
export default function RequireApproved() {
  const { isAuthenticated, isBootstrapping, isApproved, isPending, isBlocked } = useAuth();
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }}>
        <Spinner size="lg" label="Checking your account" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (isPending) return <Navigate to="/register/pending" replace />;
  if (isBlocked) return <Navigate to="/account-unavailable" replace />;
  if (!isApproved) return <Navigate to="/register/pending" replace />;

  return <Outlet />;
}

/** Keeps signed-in, approved customers away from the auth screens. */
export function RedirectIfSignedIn({ children }) {
  const { isAuthenticated, isApproved, isPending, isBlocked, isBootstrapping } = useAuth();
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <div style={{ minHeight: '50vh', display: 'grid', placeItems: 'center' }}>
        <Spinner size="lg" label="Checking your account" />
      </div>
    );
  }

  if (isAuthenticated) {
    if (isPending) return <Navigate to="/register/pending" replace />;
    if (isBlocked) return <Navigate to="/account-unavailable" replace />;
    if (isApproved) {
      const params = new URLSearchParams(location.search);
      return <Navigate to={params.get('next') || '/'} replace />;
    }
  }

  return children;
}
