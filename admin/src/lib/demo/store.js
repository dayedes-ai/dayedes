/**
 * ---------------------------------------------------------------------------
 * DEMO STORE
 * ---------------------------------------------------------------------------
 * Mutable in-memory state, seeded once from `data.js`. Every mutation the
 * admin performs writes here and is visible on subsequent reads. Nothing is
 * persisted — a reload rebuilds the fixtures from scratch, which is exactly
 * what the banner promises.
 */
import { DEMO_USER, buildFixtures, iso } from './data'

/**
 * Handler failures. It lives here rather than in `adapter.js` so the route
 * table can throw one without a circular import.
 */
export class DemoError extends Error {
  constructor(status, code, message, details = []) {
    super(message)
    this.name = 'DemoError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export const notFound = (message) => new DemoError(404, 'NOT_FOUND', message)
export const badRequest = (message, details = []) =>
  new DemoError(400, 'VALIDATION_ERROR', message, details)
export const conflict = (message) => new DemoError(409, 'CONFLICT', message)

let state = null
let counter = 0

/** Monotonic id generator for anything the reviewer creates. */
export function nextId(prefix) {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}`
}

export function seedStore() {
  state = buildFixtures(Date.now())
  state.session = {
    user: { ...DEMO_USER, lastLoginAt: iso(Date.now()) },
    accessToken: 'demo.access.token',
    refreshToken: 'demo.refresh.token',
  }
  state.imports = new Map()
  state.uploads = new Map()
  return state
}

export function getStore() {
  if (!state) seedStore()
  return state
}

export function resetStore() {
  counter = 0
  return seedStore()
}

/* -------------------------------------------------------------------------- */
/* Query helpers                                                              */
/* -------------------------------------------------------------------------- */

export const toNumber = (value, fallback = 0) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export const isTruthyParam = (value) =>
  value === true || value === 'true' || value === '1' || value === 1

export function matchesQuery(haystacks, query) {
  if (!query) return true
  const needle = String(query).trim().toLowerCase()
  if (!needle) return true
  return haystacks.some((value) => String(value ?? '').toLowerCase().includes(needle))
}

/** Envelope-compatible pagination: returns `{ rows, meta }`. */
export function paginate(rows, params = {}, defaultLimit = 20) {
  const limit = Math.max(1, Math.min(200, toNumber(params.limit, defaultLimit)))
  const total = rows.length
  const pages = Math.max(1, Math.ceil(total / limit))
  const page = Math.min(Math.max(1, toNumber(params.page, 1)), pages)
  const start = (page - 1) * limit
  return { rows: rows.slice(start, start + limit), meta: { page, limit, total, pages } }
}

export function sortBy(rows, comparators, key) {
  const comparator = comparators[key]
  return comparator ? [...rows].sort(comparator) : rows
}

export function withinRange(value, from, to) {
  if (!value) return false
  const time = new Date(value).getTime()
  if (from && time < new Date(from).getTime()) return false
  if (to && time > new Date(to).getTime()) return false
  return true
}

/* -------------------------------------------------------------------------- */
/* Derived reads                                                              */
/* -------------------------------------------------------------------------- */

export const REVENUE_STATUSES = ['confirmed', 'processing', 'shipped', 'delivered']

export function productTotals(product) {
  const variants = product.variants || []
  return {
    inventoryQuantity: variants.reduce((sum, variant) => sum + (variant.inventoryQuantity || 0), 0),
    variantCount: variants.length,
    lowStock: variants.some(
      (variant) => (variant.inventoryQuantity || 0) <= (variant.lowStockThreshold || 0),
    ),
  }
}

/** The list shape the products table expects. */
export function toProductRow(product) {
  const totals = productTotals(product)
  return { ...product, ...totals }
}

export function inventoryRows(store) {
  const rows = []
  for (const product of store.products) {
    for (const variant of product.variants || []) {
      const quantity = variant.inventoryQuantity || 0
      const threshold = variant.lowStockThreshold || 0
      rows.push({
        variantId: variant.id,
        productId: product.id,
        sku: variant.sku,
        productTitle: product.title,
        variantTitle: variant.title,
        thumbnail: product.thumbnail,
        inventoryQuantity: quantity,
        reserved: variant.reserved || 0,
        incoming: variant.incoming || 0,
        lowStockThreshold: threshold,
        allowBackorder: !!variant.allowBackorder,
        price: variant.price,
        status: quantity <= 0 ? 'out_of_stock' : quantity <= threshold ? 'low_stock' : 'in_stock',
      })
    }
  }
  return rows
}

export function findVariant(store, variantId) {
  for (const product of store.products) {
    const variant = (product.variants || []).find((item) => item.id === variantId)
    if (variant) return { product, variant }
  }
  return { product: null, variant: null }
}

export function customerStats(store, customerId) {
  const orders = store.orders.filter(
    (order) => order.userId === customerId && REVENUE_STATUSES.includes(order.status),
  )
  const lifetimeValue = orders.reduce((sum, order) => sum + order.total, 0)
  return {
    ordersCount: orders.length,
    lifetimeValue,
    averageOrderValue: orders.length ? Math.round(lifetimeValue / orders.length) : 0,
    lastOrderAt: orders.length
      ? orders.reduce((latest, order) => (order.placedAt > latest ? order.placedAt : latest), orders[0].placedAt)
      : null,
  }
}

export function lowStockCount(store) {
  return inventoryRows(store).filter((row) => row.status !== 'in_stock').length
}

export function pendingApprovalCount(store) {
  return store.customers.filter((customer) => customer.status === 'pending').length
}

/* -------------------------------------------------------------------------- */
/* Mutation helpers                                                           */
/* -------------------------------------------------------------------------- */

/** Records an entry in the activity log, exactly like the server does. */
export function recordActivity(store, action, entity, entityId, changes) {
  const actor = store.session.user
  store.activity.unshift({
    id: nextId('act'),
    actor: { id: actor.id, name: `${actor.firstName} ${actor.lastName}`, email: actor.email, role: actor.role },
    action,
    entity,
    entityId: String(entityId ?? ''),
    changes: changes ?? null,
    at: iso(Date.now()),
  })
  if (store.activity.length > 400) store.activity.length = 400
}

/** Appends a timeline entry to an order. */
export function pushTimeline(order, type, message) {
  order.timeline = [
    ...(order.timeline || []),
    { type, message, at: iso(Date.now()), by: 'Aarav Shah' },
  ]
  order.updatedAt = iso(Date.now())
}

export function touch(entity) {
  entity.updatedAt = iso(Date.now())
  return entity
}
