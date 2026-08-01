import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export const discountKeys = {
  all: ['discounts'],
  list: (params) => ['discounts', 'list', params],
}

export function useDiscounts(params) {
  return useQuery({
    queryKey: discountKeys.list(params),
    queryFn: async () => {
      const { data, meta } = await api.get('/admin/discounts', cleanParams(params))
      return { rows: data || [], meta: meta || {} }
    },
    placeholderData: (previous) => previous,
  })
}

export function useSaveDiscount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = id
        ? await api.patch(`/admin/discounts/${id}`, payload)
        : await api.post('/admin/discounts', payload)
      return data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: discountKeys.all })
      toast.success(variables.id ? 'Discount updated' : 'Discount created')
    },
  })
}

export function useDeleteDiscount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.delete(`/admin/discounts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: discountKeys.all })
      toast.success('Discount deleted')
    },
  })
}
