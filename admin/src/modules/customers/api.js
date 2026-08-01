import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export const customerKeys = {
  all: ['customers'],
  list: (params) => ['customers', 'list', params],
  detail: (id) => ['customers', 'detail', id],
}

export function useCustomers(params) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: async () => {
      const { data, meta } = await api.get('/admin/customers', cleanParams(params))
      return { rows: data || [], meta: meta || {} }
    },
    placeholderData: (previous) => previous,
  })
}

export function useCustomer(id) {
  return useQuery({
    queryKey: customerKeys.detail(id),
    queryFn: async () => {
      const { data } = await api.get(`/admin/customers/${id}`)
      return data
    },
    enabled: !!id,
  })
}

function invalidateAll(queryClient) {
  queryClient.invalidateQueries({ queryKey: customerKeys.all })
  queryClient.invalidateQueries({ queryKey: ['shell', 'badges'] })
}

/**
 * Approve / reject with an optimistic removal from the pending queue and a
 * rollback if the request fails.
 */
export function useModerateCustomer(listParams) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, note, reason }) => {
      if (action === 'approve') return api.post(`/admin/customers/${id}/approve`, { note })
      if (action === 'reject') return api.post(`/admin/customers/${id}/reject`, { reason })
      if (action === 'suspend') return api.post(`/admin/customers/${id}/suspend`)
      return api.post(`/admin/customers/${id}/reinstate`)
    },
    onMutate: async ({ id, action }) => {
      const key = customerKeys.list(listParams)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData(key)
      const nextStatus = { approve: 'approved', reject: 'rejected', suspend: 'suspended', reinstate: 'approved' }[
        action
      ]
      queryClient.setQueryData(key, (current) =>
        current
          ? {
              ...current,
              rows:
                listParams?.status === 'pending'
                  ? current.rows.filter((row) => row.id !== id)
                  : current.rows.map((row) => (row.id === id ? { ...row, status: nextStatus } : row)),
              meta: { ...current.meta, total: Math.max(0, (current.meta?.total ?? 1) - (listParams?.status === 'pending' ? 1 : 0)) },
            }
          : current,
      )
      queryClient.setQueryData(customerKeys.detail(id), (customer) =>
        customer ? { ...customer, status: nextStatus } : customer,
      )
      return { previous, key }
    },
    onError: (error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous)
      toast.error(error.message || 'Action failed — reverted')
    },
    onSuccess: (_data, variables) => {
      const labels = {
        approve: 'Customer approved',
        reject: 'Customer rejected',
        suspend: 'Customer suspended',
        reinstate: 'Customer reinstated',
      }
      toast.success(labels[variables.action])
    },
    onSettled: () => invalidateAll(queryClient),
  })
}

export function useBulkApprove(listParams) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ids) => api.post('/admin/customers/bulk-approve', { ids }),
    onMutate: async (ids) => {
      const key = customerKeys.list(listParams)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData(key)
      queryClient.setQueryData(key, (current) =>
        current ? { ...current, rows: current.rows.filter((row) => !ids.includes(row.id)) } : current,
      )
      return { previous, key }
    },
    onError: (error, _ids, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous)
      toast.error(error.message || 'Bulk approval failed — reverted')
    },
    onSuccess: (_data, ids) => toast.success(`${ids.length} customer(s) approved`),
    onSettled: () => invalidateAll(queryClient),
  })
}

export function useUpdateCustomer(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload) => api.patch(`/admin/customers/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.detail(id) })
      toast.success('Customer updated')
    },
  })
}
