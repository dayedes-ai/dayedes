import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'
import { deleteUpload } from '@/lib/uploads'

export const mediaKeys = {
  all: ['media'],
  infinite: (params) => ['media', 'infinite', params],
}

export function useMediaInfinite(params) {
  return useInfiniteQuery({
    queryKey: mediaKeys.infinite(params),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const { data, meta } = await api.get(
        '/admin/uploads/media',
        cleanParams({ ...params, page: pageParam, limit: 40 }),
      )
      return { rows: data || [], meta: meta || {}, page: pageParam }
    },
    getNextPageParam: (lastPage) => {
      const { meta, page, rows } = lastPage
      if (meta?.pages) return page < meta.pages ? page + 1 : undefined
      return rows.length === 40 ? page + 1 : undefined
    },
  })
}

export function useDeleteMedia() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (key) => deleteUpload(key),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mediaKeys.all })
      toast.success('File deleted')
    },
  })
}
