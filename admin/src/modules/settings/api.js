import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'

export const settingsKeys = { all: ['settings'] }

/** Store settings are shared: the invoice, the legal panel and settings all read them. */
export function useSettings() {
  return useQuery({
    queryKey: settingsKeys.all,
    queryFn: async () => {
      const { data } = await api.get('/content/settings')
      return data
    },
    staleTime: 60_000,
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.put('/content/settings', payload)
      return data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(settingsKeys.all, data)
      queryClient.invalidateQueries({ queryKey: settingsKeys.all })
      toast.success('Settings saved')
    },
  })
}
