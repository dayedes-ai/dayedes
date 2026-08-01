import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export const userKeys = {
  all: ['users'],
  list: (params) => ['users', 'list', params],
  roles: ['users', 'roles'],
}

export function useStaff(params) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: async () => {
      const { data, meta } = await api.get('/admin/users', cleanParams(params))
      return { rows: data || [], meta: meta || {} }
    },
  })
}

/** Drives the permission matrix — the admin never hard-codes permission keys. */
export function useRoles() {
  return useQuery({
    queryKey: userKeys.roles,
    queryFn: async () => {
      const { data } = await api.get('/admin/roles')
      return { roles: data?.roles || [], permissions: data?.permissions || [] }
    },
    staleTime: 10 * 60_000,
  })
}

export function useSaveStaff() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = id
        ? await api.patch(`/admin/users/${id}`, payload)
        : await api.post('/admin/users', payload)
      return data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: userKeys.all })
      toast.success(variables.id ? 'Staff account updated' : 'Staff account created')
    },
  })
}

export function useDeleteStaff() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all })
      toast.success('Staff account removed')
    },
  })
}
