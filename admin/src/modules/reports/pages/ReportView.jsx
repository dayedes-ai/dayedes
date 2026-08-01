import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button, Card, DataTable, DateRangePicker, PageHeader, presetRange } from '@/components'
import { DownloadIcon } from '@/icons'
import { downloadFile } from '@/lib/api'
import { formatDate, formatINR, formatNumber, formatPercent, titleCase } from '@/lib/format'
import { sortRows, useSortState, useUrlFilters } from '@/lib/hooks'
import { useReport, useReportDefinitions } from '../api'
import styles from '../reports.module.css'

const GROUP_OPTIONS = ['day', 'week', 'month']

/** Formats a cell using the column `type` declared by the API. */
function formatCell(value, type) {
  if (value === null || value === undefined || value === '') return '—'
  switch (type) {
    case 'money':
      return formatINR(value)
    case 'number':
      return formatNumber(value)
    case 'percent':
      return formatPercent(value)
    case 'date':
      return formatDate(value)
    default:
      return String(value)
  }
}

const DEFAULTS = { from: '', to: '', groupBy: 'day', preset: '30d' }

/**
 * Fully generic report renderer: columns[], rows[] and series[] come from the
 * API, so a new server-side report needs zero admin code.
 */
export default function ReportView() {
  const { report } = useParams()
  const [filters, setFilters] = useUrlFilters(DEFAULTS)
  const [sort, toggleSort] = useSortState(null)

  const range = useMemo(() => {
    if (filters.from && filters.to) return { from: filters.from, to: filters.to }
    return presetRange(filters.preset || '30d')
  }, [filters.from, filters.to, filters.preset])

  const params = { ...range, groupBy: filters.groupBy }
  const query = useReport(report, params)
  const { data: definitions = [] } = useReportDefinitions()
  const definition = definitions.find((item) => item.key === report)

  const columns = useMemo(
    () => query.data?.columns || definition?.columns || [],
    [query.data, definition],
  )
  const rows = useMemo(() => query.data?.rows || [], [query.data])
  const series = useMemo(() => query.data?.series || [], [query.data])

  const tableColumns = columns.map((column) => ({
    key: column.key,
    header: column.label,
    sortable: true,
    align: ['money', 'number', 'percent'].includes(column.type) ? 'numeric' : undefined,
    render: (row) => formatCell(row[column.key], column.type),
  }))

  const totals = useMemo(() => {
    if (!query.data?.totals) return null
    const out = {}
    columns.forEach((column, index) => {
      const value = query.data.totals[column.key]
      out[column.key] =
        value === undefined ? (index === 0 ? 'Totals' : '') : formatCell(value, column.type)
    })
    return out
  }, [query.data, columns])

  const sortedRows = useMemo(() => sortRows(rows, sort), [rows, sort])

  const chart = useMemo(() => {
    if (!series.length) return null
    const first = series[0]
    const xKey = 'date' in first ? 'date' : 'label' in first ? 'label' : Object.keys(first)[0]
    const valueKeys = Object.keys(first).filter(
      (key) => key !== xKey && typeof first[key] === 'number',
    )
    return { xKey, valueKeys, type: xKey === 'date' ? 'line' : 'bar' }
  }, [series])

  return (
    <>
      <PageHeader
        eyebrow="Insights"
        title={query.data?.label || definition?.label || titleCase(report)}
        description={query.data?.description || definition?.description}
        actions={
          <Button
            onClick={() =>
              downloadFile(`/admin/reports/${report}`, {
                params: { ...params, format: 'csv' },
                filename: `dayedes-${report}.csv`,
              })
            }
          >
            <DownloadIcon size={14} />
            Export CSV
          </Button>
        }
      />

      <div className={styles.controls}>
        <DateRangePicker
          from={range.from}
          to={range.to}
          preset={filters.preset}
          onChange={({ from, to, preset }) => setFilters({ from, to, preset })}
        />
        {definition?.groupBy !== false ? (
          <div className={styles.groupToggle} role="group" aria-label="Group by">
            {GROUP_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                className={`${styles.groupButton} ${filters.groupBy === option ? styles.groupActive : ''}`}
                aria-pressed={filters.groupBy === option}
                onClick={() => setFilters({ groupBy: option })}
              >
                {titleCase(option)}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {chart ? (
        <>
          <Card title="Trend">
            <div className={styles.chartBox}>
              <ResponsiveContainer width="100%" height="100%">
                {chart.type === 'line' ? (
                  <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" vertical={false} />
                    <XAxis
                      dataKey={chart.xKey}
                      tickFormatter={(value) => formatDate(value, 'd MMM')}
                      stroke="var(--color-text-muted)"
                      fontSize={11}
                      tickLine={false}
                    />
                    <YAxis stroke="var(--color-text-muted)" fontSize={11} tickLine={false} axisLine={false} width={70} />
                    <Tooltip
                      labelFormatter={(value) => formatDate(value)}
                      contentStyle={{
                        background: 'var(--color-surface)',
                        border: '1px solid var(--color-border)',
                        fontSize: 12,
                      }}
                    />
                    {chart.valueKeys.map((key, index) => (
                      <Line
                        key={key}
                        type="monotone"
                        dataKey={key}
                        stroke={index === 0 ? 'var(--color-primary)' : 'var(--color-accent)'}
                        strokeWidth={2}
                        dot={false}
                      />
                    ))}
                  </LineChart>
                ) : (
                  <BarChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" vertical={false} />
                    <XAxis dataKey={chart.xKey} stroke="var(--color-text-muted)" fontSize={11} tickLine={false} />
                    <YAxis stroke="var(--color-text-muted)" fontSize={11} tickLine={false} axisLine={false} width={70} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--color-surface)',
                        border: '1px solid var(--color-border)',
                        fontSize: 12,
                      }}
                    />
                    {chart.valueKeys.map((key, index) => (
                      <Bar
                        key={key}
                        dataKey={key}
                        fill={index === 0 ? 'var(--color-primary)' : 'var(--color-accent)'}
                        radius={[2, 2, 0, 0]}
                      />
                    ))}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </Card>
          <div style={{ height: 'var(--space-4)' }} />
        </>
      ) : null}

      <DataTable
        columns={tableColumns}
        rows={sortedRows}
        getRowId={(row, index) => row.id ?? row.date ?? index}
        loading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        sort={sort}
        onSort={toggleSort}
        totals={totals}
        emptyTitle="No data in this range"
        emptyDescription="Try a wider date range."
        caption={definition?.label || report}
      />
    </>
  )
}
