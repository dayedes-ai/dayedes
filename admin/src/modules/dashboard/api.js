import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export const dashboardKeys = {
  all: ['dashboard'],
  range: (range) => ['dashboard', range],
}

export function useDashboard(range = '30d') {
  return useQuery({
    queryKey: dashboardKeys.range(range),
    queryFn: async () => {
      const { data } = await api.get('/admin/dashboard', { range })
      return data
    },
  })
}
