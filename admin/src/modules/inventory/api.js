import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export const inventoryKeys = {
  all: ['inventory'],
  list: (params) => ['inventory', 'list', params],
}

export function useInventory(params) {
  return useQuery({
    queryKey: inventoryKeys.list(params),
    queryFn: async () => {
      const { data, meta } = await api.get('/admin/inventory', cleanParams(params))
      return { rows: data || [], meta: meta || {} }
    },
    placeholderData: (previous) => previous,
  })
}

/** Inline quantity edits are optimistic and roll back on failure. */
export function useUpdateInventory(params) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ variantId, ...payload }) => api.patch(`/admin/inventory/${variantId}`, payload),
    onMutate: async ({ variantId, ...payload }) => {
      const key = inventoryKeys.list(params)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData(key)
      queryClient.setQueryData(key, (current) =>
        current
          ? {
              ...current,
              rows: current.rows.map((row) =>
                row.variantId === variantId ? { ...row, ...payload } : row,
              ),
            }
          : current,
      )
      return { previous, key }
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
      queryClient.invalidateQueries({ queryKey: ['shell', 'badges'] })
    },
  })
}

export function useAdjustInventory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (adjustments) => api.post('/admin/inventory/adjust', { adjustments }),
    onSuccess: (_data, adjustments) => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
      toast.success(`${adjustments.length} adjustment(s) applied`)
    },
  })
}
