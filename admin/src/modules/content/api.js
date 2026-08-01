import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export const contentKeys = {
  pages: ['content', 'pages'],
  page: (key) => ['content', 'page', key],
  faqs: ['content', 'faqs'],
  messages: (params) => ['content', 'messages', params],
}

export function usePages() {
  return useQuery({
    queryKey: contentKeys.pages,
    queryFn: async () => {
      const { data } = await api.get('/content/pages')
      return data || []
    },
  })
}

export function usePage(key) {
  return useQuery({
    queryKey: contentKeys.page(key),
    queryFn: async () => {
      const { data } = await api.get(`/content/pages/${key}`)
      return data
    },
    enabled: !!key,
  })
}

export function useSavePage(key) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.put(`/content/pages/${key}`, payload)
      return data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(contentKeys.page(key), data)
      queryClient.invalidateQueries({ queryKey: contentKeys.pages })
      toast.success('Page saved')
    },
  })
}

export function useFaqs() {
  return useQuery({
    queryKey: contentKeys.faqs,
    queryFn: async () => {
      const { data } = await api.get('/content/faqs')
      return (data || []).slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    },
  })
}

export function useSaveFaq() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = id
        ? await api.patch(`/content/faqs/${id}`, payload)
        : await api.post('/content/faqs', payload)
      return data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: contentKeys.faqs })
      toast.success(variables.id ? 'FAQ updated' : 'FAQ added')
    },
  })
}

export function useDeleteFaq() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.delete(`/content/faqs/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.faqs })
      toast.success('FAQ deleted')
    },
  })
}

/** Drag-to-reorder FAQs — optimistic, with rollback. */
export function useReorderFaqs() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (items) =>
      Promise.all(items.map((faq, index) => api.patch(`/content/faqs/${faq.id}`, { position: index }))),
    onMutate: async (items) => {
      await queryClient.cancelQueries({ queryKey: contentKeys.faqs })
      const previous = queryClient.getQueryData(contentKeys.faqs)
      queryClient.setQueryData(contentKeys.faqs, items)
      return { previous }
    },
    onError: (error, _items, context) => {
      if (context?.previous) queryClient.setQueryData(contentKeys.faqs, context.previous)
      toast.error(error.message || 'Could not save the new order')
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: contentKeys.faqs }),
  })
}

export function useMessages(params) {
  return useQuery({
    queryKey: contentKeys.messages(params),
    queryFn: async () => {
      const { data, meta } = await api.get('/content/contact-messages', cleanParams(params))
      return { rows: data || [], meta: meta || {} }
    },
    placeholderData: (previous) => previous,
  })
}

export function useUpdateMessage(params) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }) => api.patch(`/content/contact-messages/${id}`, payload),
    onMutate: async ({ id, status }) => {
      const key = contentKeys.messages(params)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData(key)
      queryClient.setQueryData(key, (current) =>
        current
          ? { ...current, rows: current.rows.map((row) => (row.id === id ? { ...row, status } : row)) }
          : current,
      )
      return { previous, key }
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['content', 'messages'] }),
  })
}
