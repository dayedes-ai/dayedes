import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, downloadFile } from '@/lib/api'

export const importKeys = { jobs: ['import', 'jobs'] }

export const IMPORT_TYPES = [
  { value: 'products', label: 'Products & variants' },
  { value: 'inventory', label: 'Inventory levels' },
]

/** Expected CSV headers, straight from the API contract. */
export const EXPECTED_COLUMNS = {
  products: [
    'handle',
    'title',
    'subtitle',
    'description',
    'category',
    'collections',
    'status',
    'tags',
    'material',
    'care_instructions',
    'fit_notes',
    'option1_name',
    'option1_value',
    'option2_name',
    'option2_value',
    'sku',
    'price',
    'compare_at_price',
    'inventory_quantity',
    'low_stock_threshold',
    'weight_grams',
    'barcode',
    'image_urls',
    'seo_title',
    'seo_description',
  ],
  inventory: ['sku', 'inventory_quantity', 'low_stock_threshold', 'allow_backorder'],
}

export const REQUIRED_COLUMNS = {
  products: ['handle', 'title', 'sku', 'price'],
  inventory: ['sku', 'inventory_quantity'],
}

export function downloadTemplate(type) {
  return downloadFile('/admin/import/template', {
    params: { type },
    filename: `dayedes-${type}-template.csv`,
  })
}

export function usePreviewImport() {
  return useMutation({
    mutationFn: async ({ file, type, mapping }) => {
      const form = new FormData()
      form.append('file', file)
      form.append('type', type)
      if (mapping) form.append('mapping', JSON.stringify(mapping))
      const { data } = await api.post('/admin/import/preview', form)
      return data
    },
  })
}

export function useCommitImport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ importId, mapping }) => {
      const { data } = await api.post('/admin/import/commit', { importId, mapping })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: importKeys.jobs })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
    },
  })
}

export function useImportJobs() {
  return useQuery({
    queryKey: importKeys.jobs,
    queryFn: async () => {
      const { data } = await api.get('/admin/import/jobs')
      return data || []
    },
  })
}
