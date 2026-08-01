import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export const productKeys = {
  all: ['products'],
  list: (params) => ['products', 'list', params],
  detail: (id) => ['products', 'detail', id],
  categories: ['categories'],
  collections: ['collections'],
}

export function useProducts(params) {
  return useQuery({
    queryKey: productKeys.list(params),
    queryFn: async () => {
      const { data, meta } = await api.get('/admin/products', cleanParams(params))
      return { rows: data || [], meta: meta || { total: (data || []).length, page: 1, pages: 1 } }
    },
    placeholderData: (previous) => previous,
  })
}

export function useProduct(id) {
  return useQuery({
    queryKey: productKeys.detail(id),
    queryFn: async () => {
      const { data } = await api.get(`/admin/products/${id}`)
      return data
    },
    enabled: !!id && id !== 'new',
  })
}

export function useCategories() {
  return useQuery({
    queryKey: productKeys.categories,
    queryFn: async () => {
      const { data } = await api.get('/admin/categories')
      return data || []
    },
    staleTime: 5 * 60_000,
  })
}

export function useCollections() {
  return useQuery({
    queryKey: productKeys.collections,
    queryFn: async () => {
      const { data } = await api.get('/admin/collections')
      return data || []
    },
    staleTime: 5 * 60_000,
  })
}

export function useCreateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.post('/admin/products', payload)
      return data
    },
    onSuccess: (product) => {
      queryClient.invalidateQueries({ queryKey: productKeys.all })
      toast.success(`“${product?.title || 'Product'}” created`)
    },
  })
}

export function useUpdateProduct(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.patch(`/admin/products/${id}`, payload)
      return data
    },
    onSuccess: (product) => {
      queryClient.setQueryData(productKeys.detail(id), product)
      queryClient.invalidateQueries({ queryKey: ['products', 'list'] })
      toast.success('Product saved')
    },
  })
}

export function useDeleteProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.delete(`/admin/products/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productKeys.all })
      toast.success('Product deleted')
    },
  })
}

export function useDuplicateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id) => {
      const { data } = await api.post(`/admin/products/${id}/duplicate`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products', 'list'] })
      toast.success('Product duplicated')
    },
  })
}

export function useBulkProducts() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ action, ids, payload }) => api.post('/admin/products/bulk', { action, ids, payload }),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: productKeys.all })
      toast.success(`${variables.ids.length} product(s) updated`)
    },
  })
}

/** Drag & drop image ordering — persisted immediately for saved products. */
export function useReorderImages(productId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (imageIds) => api.patch(`/admin/products/${productId}/images/reorder`, { imageIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productKeys.detail(productId) })
    },
  })
}

export function useDeleteImage(productId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (imageId) => api.delete(`/admin/products/${productId}/images/${imageId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productKeys.detail(productId) })
    },
  })
}

export function useMediaLibrary(params) {
  return useQuery({
    queryKey: ['media', 'library', params],
    queryFn: async () => {
      const { data, meta } = await api.get('/admin/uploads/media', cleanParams(params))
      return { rows: data || [], meta: meta || {} }
    },
  })
}
