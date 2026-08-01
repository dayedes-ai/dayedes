import { createContext, useContext, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/auth/AuthContext'
import { api } from '@/lib/api'

const BadgeContext = createContext({ pendingApprovals: 0, lowStock: 0, isLoading: false })

/**
 * Live counters used by the sidebar badges and the topbar approvals bell.
 * Modules reference them by key (`nav.items[].badge = 'pendingApprovals'`).
 */
export function BadgeProvider({ children }) {
  const { isAuthenticated } = useAuth()

  const { data, isLoading } = useQuery({
    queryKey: ['shell', 'badges'],
    queryFn: async () => {
      const { data: payload } = await api.get('/admin/dashboard', { range: '30d' })
      return payload?.kpis || {}
    },
    enabled: isAuthenticated,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
    retry: 1,
  })

  const value = useMemo(
    () => ({
      pendingApprovals: Number(data?.pendingApprovals) || 0,
      lowStock: Number(data?.lowStock) || 0,
      isLoading,
    }),
    [data, isLoading],
  )

  return <BadgeContext.Provider value={value}>{children}</BadgeContext.Provider>
}

export function useBadges() {
  return useContext(BadgeContext)
}
