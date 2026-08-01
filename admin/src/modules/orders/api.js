import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export const orderKeys = {
  all: ['orders'],
  list: (params) => ['orders', 'list', params],
  detail: (id) => ['orders', 'detail', id],
  invoice: (id) => ['orders', 'invoice', id],
}

export function useOrders(params) {
  return useQuery({
    queryKey: orderKeys.list(params),
    queryFn: async () => {
      const { data, meta } = await api.get('/admin/orders', cleanParams(params))
      return { rows: data || [], meta: meta || {} }
    },
    placeholderData: (previous) => previous,
  })
}

export function useOrder(id) {
  return useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: async () => {
      const { data } = await api.get(`/admin/orders/${id}`)
      return data
    },
    enabled: !!id,
  })
}

export function useInvoice(id, enabled = true) {
  return useQuery({
    queryKey: orderKeys.invoice(id),
    queryFn: async () => {
      const { data } = await api.get(`/admin/orders/${id}/invoice`)
      return data
    },
    enabled: !!id && enabled,
  })
}

/** Status changes update the cache immediately and roll back on failure. */
export function useUpdateOrderStatus(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload) => api.patch(`/admin/orders/${id}/status`, payload),
    onMutate: async ({ status }) => {
      await queryClient.cancelQueries({ queryKey: orderKeys.detail(id) })
      const previous = queryClient.getQueryData(orderKeys.detail(id))
      queryClient.setQueryData(orderKeys.detail(id), (order) =>
        order ? { ...order, status } : order,
      )
      return { previous }
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(orderKeys.detail(id), context.previous)
    },
    onSuccess: () => toast.success('Order status updated'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.all })
    },
  })
}

export function useUpdateFulfillment(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload) => api.patch(`/admin/orders/${id}/fulfillment`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.all })
      toast.success('Fulfilment updated')
    },
  })
}

export function useRefundOrder(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload) => api.post(`/admin/orders/${id}/refund`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.all })
      toast.success('Refund recorded')
    },
  })
}

export function useAddOrderNote(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (message) => api.post(`/admin/orders/${id}/note`, { message }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) })
      toast.success('Note added')
    },
  })
}
