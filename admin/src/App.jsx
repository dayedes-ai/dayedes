import { Suspense } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { Navigate, RouterProvider, createBrowserRouter, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from '@/auth/AuthContext'
import LoginPage from '@/auth/LoginPage'
import RequirePermission from '@/auth/RequirePermission'
import { EmptyState, ErrorBoundary, Skeleton } from '@/components'
import { queryClient } from '@/lib/queryClient'
import { buildRoutes } from '@/modules/registry'
import AppShell from '@/shell/AppShell'
import shellStyles from '@/shell/shell.module.css'

function RouteFallback() {
  return (
    <div className={shellStyles.routeFallback}>
      <Skeleton width={220} height={28} />
      <Skeleton height={44} />
      <Skeleton height={320} />
    </div>
  )
}

/** One place that wraps every module route: guard + suspense + error boundary. */
function wrapRoute(element, { permissions }) {
  return (
    <RequirePermission permissions={permissions}>
      <ErrorBoundary>
        <Suspense fallback={<RouteFallback />}>{element}</Suspense>
      </ErrorBoundary>
    </RequirePermission>
  )
}

function ProtectedShell() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <RouteFallback />
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
  }
  return <AppShell />
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: <ProtectedShell />,
    children: [
      ...buildRoutes(wrapRoute),
      {
        path: '*',
        element: (
          <EmptyState
            title="Page not found"
            description="That route does not belong to any installed module."
          />
        ),
      },
    ],
  },
])

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: 'var(--color-surface)',
              color: 'var(--color-text)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-sm)',
              fontSize: 'var(--fs-sm)',
              boxShadow: 'var(--shadow-md)',
            },
          }}
        />
      </AuthProvider>
    </QueryClientProvider>
  )
}
