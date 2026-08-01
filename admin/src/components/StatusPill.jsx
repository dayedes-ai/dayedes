import { titleCase } from '@/lib/format'
import Badge from './Badge'

/** Status -> tone map per BRAND.md (pending=warning, approved/paid=sage, ...). */
const TONE_BY_STATUS = {
  pending: 'warning',
  unpaid: 'warning',
  unfulfilled: 'warning',
  new: 'warning',
  processing: 'info',
  confirmed: 'info',
  authorized: 'info',
  partially_fulfilled: 'info',
  partially_refunded: 'info',
  shipped: 'info',
  read: 'info',
  running: 'info',
  queued: 'neutral',
  approved: 'success',
  paid: 'success',
  delivered: 'success',
  fulfilled: 'success',
  published: 'success',
  active: 'success',
  resolved: 'success',
  completed: 'success',
  in_stock: 'success',
  rejected: 'danger',
  cancelled: 'danger',
  failed: 'danger',
  suspended: 'danger',
  out_of_stock: 'danger',
  error: 'danger',
  refunded: 'neutral',
  returned: 'neutral',
  draft: 'neutral',
  archived: 'neutral',
  inactive: 'neutral',
  scheduled: 'accent',
  expired: 'neutral',
  low_stock: 'warning',
}

export default function StatusPill({ status, label, tone }) {
  const key = String(status || '').toLowerCase()
  return <Badge tone={tone || TONE_BY_STATUS[key] || 'neutral'}>{label || titleCase(status || '—')}</Badge>
}
