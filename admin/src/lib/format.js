import { format, formatDistanceToNowStrict, isValid, parseISO } from 'date-fns'

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const inrCompact = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

/** Money is transported as integer paise everywhere — convert in one place. */
export function paiseToRupees(paise) {
  const n = Number(paise)
  if (!Number.isFinite(n)) return 0
  return n / 100
}

export function rupeesToPaise(rupees) {
  const n = Number(rupees)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100)
}

export function formatINR(paise, { compact = false } = {}) {
  const n = Number(paise)
  if (!Number.isFinite(n)) return '—'
  return compact ? inrCompact.format(n / 100) : inr.format(n / 100)
}

export function formatNumber(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return new Intl.NumberFormat('en-IN').format(n)
}

export function formatPercent(value, { digits = 1 } = {}) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return `${n > 0 ? '+' : ''}${n.toFixed(digits)}%`
}

function toDate(value) {
  if (!value) return null
  const d = value instanceof Date ? value : parseISO(String(value))
  return isValid(d) ? d : null
}

export function formatDate(value, pattern = 'd MMM yyyy') {
  const d = toDate(value)
  return d ? format(d, pattern) : '—'
}

export function formatDateTime(value) {
  const d = toDate(value)
  return d ? format(d, 'd MMM yyyy, h:mm a') : '—'
}

export function formatRelative(value) {
  const d = toDate(value)
  return d ? `${formatDistanceToNowStrict(d)} ago` : '—'
}

export function toISODate(value) {
  const d = toDate(value)
  return d ? format(d, 'yyyy-MM-dd') : ''
}

export function initials(first = '', last = '') {
  return `${String(first).charAt(0)}${String(last).charAt(0)}`.toUpperCase() || '?'
}

export function fullName(user) {
  if (!user) return '—'
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim()
  return name || user.email || '—'
}

export function formatBytes(bytes) {
  const n = Number(bytes)
  if (!Number.isFinite(n) || n <= 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), units.length - 1)
  return `${(n / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

export function titleCase(value = '') {
  return String(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function slugify(value = '') {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function truncate(value = '', max = 60) {
  const s = String(value)
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}
