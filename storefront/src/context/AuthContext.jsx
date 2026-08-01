import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AUTH_EVENTS,
  clearAccessToken,
  getAccessToken,
  onAuthEvent,
  setAccessToken,
} from '@/lib/api';
import { useLogin, useLogout, useMe, useRegister, qk } from '@/lib/queries';
import { USER_STATUS, PUBLIC_ROUTES } from '@/lib/constants';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [hasToken, setHasToken] = useState(() => Boolean(getAccessToken()));
  const [blockedReason, setBlockedReason] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const meQuery = useMe({ enabled: hasToken });
  const loginMutation = useLogin();
  const registerMutation = useRegister();
  const logoutMutation = useLogout();

  const user = hasToken ? meQuery.data ?? null : null;

  const resetSession = useCallback(() => {
    clearAccessToken();
    setHasToken(false);
    queryClient.removeQueries({ queryKey: qk.me });
    queryClient.removeQueries({ queryKey: qk.cart });
    queryClient.clear();
  }, [queryClient]);

  const login = useCallback(
    async (credentials) => {
      const data = await loginMutation.mutateAsync(credentials);
      if (data?.accessToken) setAccessToken(data.accessToken);
      setHasToken(true);
      if (data?.user) queryClient.setQueryData(qk.me, data.user);
      return data?.user ?? null;
    },
    [loginMutation, queryClient],
  );

  const register = useCallback(
    async (payload) => registerMutation.mutateAsync(payload),
    [registerMutation],
  );

  const logout = useCallback(
    async ({ redirectTo = '/login' } = {}) => {
      try {
        if (getAccessToken()) await logoutMutation.mutateAsync();
      } catch {
        /* the local session is cleared regardless of the server outcome */
      }
      resetSession();
      navigate(redirectTo, { replace: true });
    },
    [logoutMutation, navigate, resetSession],
  );

  /* --- react to interceptor events --- */
  useEffect(() => {
    const offUnauth = onAuthEvent(AUTH_EVENTS.UNAUTHENTICATED, () => {
      setHasToken(false);
      queryClient.removeQueries({ queryKey: qk.me });
    });

    const offPending = onAuthEvent(AUTH_EVENTS.PENDING_APPROVAL, () => {
      queryClient.invalidateQueries({ queryKey: qk.me });
      if (window.location.pathname !== '/register/pending') {
        navigate('/register/pending', { replace: true });
      }
    });

    const offBlocked = onAuthEvent(AUTH_EVENTS.BLOCKED, (event) => {
      setBlockedReason(event.detail?.message || null);
      queryClient.invalidateQueries({ queryKey: qk.me });
      if (window.location.pathname !== '/account-unavailable') {
        navigate('/account-unavailable', { replace: true });
      }
    });

    return () => {
      offUnauth();
      offPending();
      offBlocked();
    };
  }, [navigate, queryClient]);

  /* --- a hard 401 while browsing a gated page sends you to sign-in --- */
  useEffect(() => {
    if (hasToken || meQuery.isFetching) return;
    const isPublic = PUBLIC_ROUTES.some(
      (route) => location.pathname === route || location.pathname.startsWith(`${route}/`),
    );
    if (!isPublic && meQuery.isError) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`, {
        replace: true,
      });
    }
  }, [hasToken, location.pathname, location.search, meQuery.isError, meQuery.isFetching, navigate]);

  const status = user?.status ?? null;

  const value = useMemo(
    () => ({
      user,
      status,
      blockedReason: blockedReason || user?.rejectionReason || null,
      isBootstrapping: hasToken && meQuery.isLoading,
      isAuthenticated: Boolean(user),
      isApproved: status === USER_STATUS.APPROVED,
      isPending: status === USER_STATUS.PENDING,
      isBlocked: status === USER_STATUS.REJECTED || status === USER_STATUS.SUSPENDED,
      error: meQuery.error ?? null,
      login,
      register,
      logout,
      refresh: () => queryClient.invalidateQueries({ queryKey: qk.me }),
      isLoggingIn: loginMutation.isPending,
      isRegistering: registerMutation.isPending,
    }),
    [
      user,
      status,
      blockedReason,
      hasToken,
      meQuery.isLoading,
      meQuery.error,
      login,
      register,
      logout,
      queryClient,
      loginMutation.isPending,
      registerMutation.isPending,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
