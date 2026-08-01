import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export const reportKeys = {
  definitions: ['reports', 'definitions'],
  run: (report, params) => ['reports', 'run', report, params],
}

/** The report list drives the whole module — no report is hard-coded here. */
export function useReportDefinitions() {
  return useQuery({
    queryKey: reportKeys.definitions,
    queryFn: async () => {
      const { data } = await api.get('/admin/reports')
      return data || []
    },
    staleTime: 5 * 60_000,
  })
}

export function useReport(report, params) {
  return useQuery({
    queryKey: reportKeys.run(report, params),
    queryFn: async () => {
      const { data } = await api.get(`/admin/reports/${report}`, cleanParams(params))
      return data
    },
    enabled: !!report,
    placeholderData: (previous) => previous,
  })
}
