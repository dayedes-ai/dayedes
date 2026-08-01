import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export const activityKeys = {
  list: (params) => ['activity', 'list', params],
}

export function useActivity(params) {
  return useQuery({
    queryKey: activityKeys.list(params),
    queryFn: async () => {
      const { data, meta } = await api.get('/admin/activity', cleanParams(params))
      return { rows: data || [], meta: meta || {} }
    },
    placeholderData: (previous) => previous,
  })
}
