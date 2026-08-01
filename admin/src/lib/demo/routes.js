/**
 * ---------------------------------------------------------------------------
 * DEMO ROUTE TABLE
 * ---------------------------------------------------------------------------
 * Every endpoint the admin calls, matched on method + path pattern with
 * `:param` capture, resolved against the in-memory store. Paths mirror
 * `docs/API_CONTRACT.md` exactly (minus the `/api` prefix, which the adapter
 * strips). Anything not listed here rejects with a 404 naming the method and
 * path — a silent `undefined` is the worst possible failure in a demo.
 *
 * Ordering matters: literal segments are registered before their `:param`
 * siblings (`/admin/products/bulk` before `/admin/products/:id`).
 */
import { parseCSV, toCSV } from '@/lib/csv'
import {
  DEMO_UPLOAD_PATH,
  DEMO_UPLOAD_ORIGIN,
  DAY,
  PERMISSIONS,
  PERMISSION_KEYS,
  ROLE_DEFINITIONS,
  img,
  iso,
  slugify,
} from './data'
import {
  REVENUE_STATUSES,
  badRequest,
  conflict,
  customerStats,
  findVariant,
  inventoryRows,
  lowStockCount,
  matchesQuery,
  nextId,
  notFound,
  paginate,
  pendingApprovalCount,
  pushTimeline,
  recordActivity,
  toNumber,
  toProductRow,
  touch,
  withinRange,
  isTruthyParam,
} from './store'

const ok = (data, meta) => (meta === undefined ? { data } : { data, meta })
const created = (data) => ({ data, status: 201 })

/** A real Blob, with a BOM, so Excel opens the download correctly. */
const csvBlob = (text) => new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8;' })

/** `Object.assign` that ignores `undefined` values (react-hook-form sends them). */
function assignDefined(target, source) {
  for (const [key, value] of Object.entries(source || {})) {
    if (value !== undefined) target[key] = value
  }
  return target
}

const startOfDay = (value) => {
  const date = new Date(value)
  date.setHours(0, 0, 0, 0)
  return date
}
const endOfDay = (value) => {
  const date = new Date(value)
  date.setHours(23, 59, 59, 999)
  return date
}
const isoDay = (value) => new Date(value).toISOString().slice(0, 10)

/* ========================================================================== */
/* Auth                                                                       */
/* ========================================================================== */

const authRoutes = [
  {
    method: 'post',
    pattern: '/auth/login',
    handler: ({ store, body }) => {
      if (!body?.email) throw badRequest('Email is required', [{ field: 'email', message: 'Email is required' }])
      // Demo mode has no password wall: any credentials sign you in as the
      // demo operator, and `/login` stays reachable so the screen is reviewable.
      store.session.user = { ...store.session.user, lastLoginAt: iso(Date.now()) }
      return ok({
        user: store.session.user,
        accessToken: store.session.accessToken,
        refreshToken: store.session.refreshToken,
      })
    },
  },
  { method: 'post', pattern: '/auth/logout', handler: () => ok({ loggedOut: true }) },
  {
    method: 'post',
    pattern: '/auth/refresh',
    handler: ({ store }) =>
      ok({ accessToken: store.session.accessToken, refreshToken: store.session.refreshToken }),
  },
  { method: 'get', pattern: '/auth/me', handler: ({ store }) => ok({ user: store.session.user }) },
  {
    method: 'patch',
    pattern: '/auth/me',
    handler: ({ store, body }) => {
      Object.assign(store.session.user, body || {})
      return ok({ user: store.session.user })
    },
  },
]

/* ========================================================================== */
/* Dashboard                                                                  */
/* ========================================================================== */

const RANGE_DAYS = { '7d': 7, '30d': 30, '90d': 90, '12m': 365 }

function bucketKey(value, groupBy) {
  const date = new Date(value)
  if (groupBy === 'month') return `${date.toISOString().slice(0, 7)}-01`
  if (groupBy === 'week') {
    const start = startOfDay(date)
    start.setDate(start.getDate() - start.getDay())
    return isoDay(start)
  }
  return isoDay(date)
}

function seriesBuckets(from, to, groupBy) {
  const keys = []
  const cursor = startOfDay(from)
  const end = endOfDay(to)
  while (cursor <= end) {
    keys.push(bucketKey(cursor, groupBy))
    if (groupBy === 'month') cursor.setMonth(cursor.getMonth() + 1)
    else if (groupBy === 'week') cursor.setDate(cursor.getDate() + 7)
    else cursor.setDate(cursor.getDate() + 1)
  }
  return [...new Set(keys)]
}

const deltaPct = (current, previous) => {
  if (!previous) return current ? 100 : 0
  return Math.round(((current - previous) / previous) * 1000) / 10
}

function revenueOrdersIn(store, from, to) {
  return store.orders.filter(
    (order) => REVENUE_STATUSES.includes(order.status) && withinRange(order.placedAt, from, to),
  )
}

const dashboardRoutes = [
  {
    method: 'get',
    pattern: '/admin/dashboard',
    handler: ({ store, query }) => {
      const days = RANGE_DAYS[query.range] || 30
      const groupBy = days > 120 ? 'month' : 'day'
      const now = Date.now()
      const to = endOfDay(now)
      const from = startOfDay(now - (days - 1) * DAY)
      const previousTo = new Date(from.getTime() - 1)
      const previousFrom = startOfDay(from.getTime() - days * DAY)

      const current = revenueOrdersIn(store, from, to)
      const previous = revenueOrdersIn(store, previousFrom, previousTo)

      const sum = (orders) => orders.reduce((total, order) => total + order.total, 0)
      const revenue = sum(current)
      const previousRevenue = sum(previous)
      const aov = current.length ? Math.round(revenue / current.length) : 0
      const previousAov = previous.length ? Math.round(previousRevenue / previous.length) : 0

      const newCustomers = store.customers.filter((customer) => withinRange(customer.createdAt, from, to))
      const previousCustomers = store.customers.filter((customer) =>
        withinRange(customer.createdAt, previousFrom, previousTo),
      )

      const byBucket = new Map(seriesBuckets(from, to, groupBy).map((key) => [key, { date: key, revenue: 0, orders: 0 }]))
      for (const order of current) {
        const key = bucketKey(order.placedAt, groupBy)
        const entry = byBucket.get(key)
        if (!entry) continue
        entry.revenue += order.total
        entry.orders += 1
      }

      const unitsByProduct = new Map()
      for (const order of current) {
        for (const item of order.items) {
          const entry = unitsByProduct.get(item.productId) || {
            id: item.productId,
            title: item.title,
            thumbnail: item.thumbnail,
            unitsSold: 0,
            revenue: 0,
          }
          entry.unitsSold += item.quantity
          entry.revenue += item.lineTotal
          unitsByProduct.set(item.productId, entry)
        }
      }

      const inRangeAll = store.orders.filter((order) => withinRange(order.placedAt, from, to))
      const statusCounts = new Map()
      for (const order of inRangeAll) {
        statusCounts.set(order.status, (statusCounts.get(order.status) || 0) + 1)
      }

      return ok({
        range: query.range || '30d',
        kpis: {
          revenue: { value: revenue, deltaPct: deltaPct(revenue, previousRevenue) },
          orders: { value: current.length, deltaPct: deltaPct(current.length, previous.length) },
          aov: { value: aov, deltaPct: deltaPct(aov, previousAov) },
          newCustomers: {
            value: newCustomers.length,
            deltaPct: deltaPct(newCustomers.length, previousCustomers.length),
          },
          pendingApprovals: pendingApprovalCount(store),
          lowStock: lowStockCount(store),
        },
        revenueSeries: [...byBucket.values()],
        topProducts: [...unitsByProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6),
        recentOrders: store.orders.slice(0, 6),
        statusBreakdown: [...statusCounts.entries()]
          .map(([status, count]) => ({ status, count }))
          .sort((a, b) => b.count - a.count),
      })
    },
  },
]

/* ========================================================================== */
/* Products, categories & collections                                         */
/* ========================================================================== */

const PRODUCT_SORTS = {
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  name_asc: (a, b) => a.title.localeCompare(b.title),
  price_asc: (a, b) => a.priceRange.min - b.priceRange.min,
  price_desc: (a, b) => b.priceRange.min - a.priceRange.min,
  popular: (a, b) => (b.rating?.count || 0) - (a.rating?.count || 0),
}

function categoryIdsFor(store, value) {
  const root = store.categories.find((category) => category.id === value || category.slug === value)
  if (!root) return null
  const ids = new Set([root.id])
  let added = true
  while (added) {
    added = false
    for (const category of store.categories) {
      if (category.parentId && ids.has(category.parentId) && !ids.has(category.id)) {
        ids.add(category.id)
        added = true
      }
    }
  }
  return ids
}

function recalcProduct(product) {
  const prices = (product.variants || []).map((variant) => variant.price || 0)
  product.priceRange = prices.length
    ? { min: Math.min(...prices), max: Math.max(...prices) }
    : { min: 0, max: 0 }
  const primary = (product.images || []).find((image) => image.isPrimary) || (product.images || [])[0]
  product.thumbnail = primary?.url || ''
  ;(product.images || []).forEach((image, index) => {
    image.position = index
    if (!image.id) image.id = nextId('img')
  })
  ;(product.variants || []).forEach((variant) => {
    if (!variant.id) variant.id = nextId('var')
    if (variant.inventoryQuantity === undefined) variant.inventoryQuantity = 0
    if (variant.lowStockThreshold === undefined) variant.lowStockThreshold = 4
  })
  return touch(product)
}

function applyProductPayload(store, product, payload) {
  const {
    categoryId, collectionIds, images, variants, options, seo, ...rest
  } = payload || {}

  // `undefined` must never clobber an existing field — react-hook-form and the
  // import mapper both emit sparse payloads.
  assignDefined(product, rest)

  if (categoryId !== undefined) {
    const category = store.categories.find((entry) => entry.id === categoryId) || null
    product.categoryId = category?.id || null
    product.category = category ? { id: category.id, name: category.name, slug: category.slug } : null
  }
  if (collectionIds !== undefined) {
    product.collections = store.collections
      .filter((collection) => (collectionIds || []).includes(collection.id))
      .map((collection) => ({ id: collection.id, name: collection.name, slug: collection.slug }))
  }
  if (images !== undefined) {
    product.images = (images || []).map((image, index) => ({
      id: image.id || nextId('img'),
      key: image.key || '',
      url: image.url,
      alt: image.alt || '',
      position: index,
      isPrimary: !!image.isPrimary,
    }))
    if (product.images.length && !product.images.some((image) => image.isPrimary)) {
      product.images[0].isPrimary = true
    }
  }
  if (options !== undefined) product.options = options || []
  if (variants !== undefined) {
    product.variants = (variants || []).map((variant) => ({
      reserved: 0,
      incoming: 0,
      allowBackorder: false,
      compareAtPrice: null,
      barcode: '',
      weightGrams: 0,
      image: null,
      ...variant,
      id: variant.id || nextId('var'),
      inventoryQuantity: toNumber(variant.inventoryQuantity, 0),
      lowStockThreshold: toNumber(variant.lowStockThreshold, 4),
      price: toNumber(variant.price, 0),
    }))
  }
  if (seo !== undefined) product.seo = { title: seo?.title || '', description: seo?.description || '' }
  if (payload?.title && !payload.slug && !product.slug) product.slug = slugify(payload.title)
  if (payload?.slug) product.slug = slugify(payload.slug)
  product.handle = product.slug
  return recalcProduct(product)
}

function requireProduct(store, id) {
  const product = store.products.find((entry) => entry.id === id || entry.slug === id)
  if (!product) throw notFound(`No product with id ${id}`)
  return product
}

function blankProduct() {
  const now = iso(Date.now())
  return {
    id: nextId('prd'),
    slug: '',
    handle: '',
    title: '',
    subtitle: '',
    description: '',
    status: 'draft',
    categoryId: null,
    category: null,
    collections: [],
    images: [],
    thumbnail: '',
    priceRange: { min: 0, max: 0 },
    currency: 'INR',
    compareAtPrice: null,
    options: [],
    variants: [],
    material: '',
    careInstructions: '',
    fitNotes: '',
    sizeGuideKey: 'womens-apparel',
    tags: [],
    isFeatured: false,
    isNewArrival: false,
    rating: { average: 0, count: 0 },
    seo: { title: '', description: '' },
    createdAt: now,
    updatedAt: now,
  }
}

const productRoutes = [
  {
    method: 'get',
    pattern: '/admin/products',
    handler: ({ store, query }) => {
      let rows = store.products.slice()
      if (query.q) {
        rows = rows.filter((product) =>
          matchesQuery(
            [
              product.title,
              product.subtitle,
              product.slug,
              (product.tags || []).join(' '),
              (product.variants || []).map((variant) => variant.sku).join(' '),
            ],
            query.q,
          ),
        )
      }
      if (query.status) rows = rows.filter((product) => product.status === query.status)
      if (query.category) {
        const ids = categoryIdsFor(store, query.category)
        rows = ids ? rows.filter((product) => ids.has(product.categoryId)) : []
      }
      if (query.collection) {
        rows = rows.filter((product) =>
          (product.collections || []).some(
            (collection) => collection.id === query.collection || collection.slug === query.collection,
          ),
        )
      }
      if (isTruthyParam(query.lowStock)) {
        rows = rows.filter((product) =>
          (product.variants || []).some(
            (variant) => (variant.inventoryQuantity || 0) <= (variant.lowStockThreshold || 0),
          ),
        )
      }
      rows = [...rows].sort(PRODUCT_SORTS[query.sort] || PRODUCT_SORTS.newest)
      const page = paginate(rows.map(toProductRow), query, 20)
      return ok(page.rows, page.meta)
    },
  },
  {
    method: 'post',
    pattern: '/admin/products/bulk',
    handler: ({ store, body }) => {
      const { action, ids = [], payload } = body || {}
      const targets = store.products.filter((product) => ids.includes(product.id))
      if (!action) throw badRequest('A bulk action is required')
      if (action === 'delete') {
        store.products = store.products.filter((product) => !ids.includes(product.id))
      } else {
        for (const product of targets) {
          if (action === 'publish') product.status = 'published'
          else if (action === 'unpublish') product.status = 'draft'
          else if (action === 'archive') product.status = 'archived'
          else if (action === 'assign-category') {
            const category = store.categories.find((entry) => entry.id === payload?.categoryId)
            product.categoryId = category?.id || null
            product.category = category
              ? { id: category.id, name: category.name, slug: category.slug }
              : null
          } else throw badRequest(`Unsupported bulk action "${action}"`)
          touch(product)
        }
      }
      recordActivity(store, `product.bulk_${action}`, 'product', ids.join(','), { count: targets.length })
      return ok({ action, matched: targets.length, modified: targets.length })
    },
  },
  {
    method: 'post',
    pattern: '/admin/products',
    handler: ({ store, body }) => {
      if (!body?.title) throw badRequest('Title is required', [{ field: 'title', message: 'Title is required' }])
      const product = blankProduct()
      product.slug = slugify(body.slug || body.title)
      if (store.products.some((entry) => entry.slug === product.slug)) {
        product.slug = `${product.slug}-${store.products.length + 1}`
      }
      applyProductPayload(store, product, body)
      product.createdAt = iso(Date.now())
      store.products.unshift(product)
      recordActivity(store, 'product.created', 'product', product.id, { title: product.title })
      return created(toProductRow(product))
    },
  },
  {
    method: 'get',
    pattern: '/admin/products/:id',
    handler: ({ store, params }) => ok(toProductRow(requireProduct(store, params.id))),
  },
  {
    method: 'patch',
    pattern: '/admin/products/:id',
    handler: ({ store, params, body }) => {
      const product = requireProduct(store, params.id)
      applyProductPayload(store, product, body)
      recordActivity(store, 'product.updated', 'product', product.id, { title: product.title, status: product.status })
      return ok(toProductRow(product))
    },
  },
  {
    method: 'delete',
    pattern: '/admin/products/:id',
    handler: ({ store, params }) => {
      const product = requireProduct(store, params.id)
      store.products = store.products.filter((entry) => entry.id !== product.id)
      recordActivity(store, 'product.deleted', 'product', product.id, { title: product.title })
      return ok({ deleted: true, id: product.id })
    },
  },
  {
    method: 'post',
    pattern: '/admin/products/:id/duplicate',
    handler: ({ store, params }) => {
      const source = requireProduct(store, params.id)
      const copy = JSON.parse(JSON.stringify(source))
      copy.id = nextId('prd')
      copy.title = `${source.title} (copy)`
      copy.slug = `${source.slug}-copy-${store.products.length + 1}`
      copy.handle = copy.slug
      copy.status = 'draft'
      copy.images = copy.images.map((image) => ({ ...image, id: nextId('img') }))
      copy.variants = copy.variants.map((variant, index) => ({
        ...variant,
        id: nextId('var'),
        sku: `${variant.sku}-C${index + 1}`,
      }))
      copy.createdAt = iso(Date.now())
      copy.updatedAt = copy.createdAt
      store.products.unshift(copy)
      recordActivity(store, 'product.duplicated', 'product', copy.id, { from: source.id })
      return created(toProductRow(copy))
    },
  },
  {
    method: 'patch',
    pattern: '/admin/products/:id/images/reorder',
    handler: ({ store, params, body }) => {
      const product = requireProduct(store, params.id)
      const order = body?.imageIds || []
      const byId = new Map(product.images.map((image) => [image.id, image]))
      const reordered = order.map((id) => byId.get(id)).filter(Boolean)
      const remainder = product.images.filter((image) => !order.includes(image.id))
      product.images = [...reordered, ...remainder]
      recalcProduct(product)
      recordActivity(store, 'product.images_reordered', 'product', product.id, { imageIds: order })
      return ok(toProductRow(product))
    },
  },
  {
    method: 'delete',
    pattern: '/admin/products/:id/images/:imageId',
    handler: ({ store, params }) => {
      const product = requireProduct(store, params.id)
      const before = product.images.length
      product.images = product.images.filter((image) => image.id !== params.imageId)
      if (product.images.length === before) throw notFound(`No image ${params.imageId} on this product`)
      recalcProduct(product)
      return ok({ deleted: true, id: params.imageId })
    },
  },
  {
    method: 'post',
    pattern: '/admin/products/:id/variants',
    handler: ({ store, params, body }) => {
      const product = requireProduct(store, params.id)
      const variant = { ...body, id: nextId('var') }
      product.variants.push(variant)
      recalcProduct(product)
      return created(variant)
    },
  },
  {
    method: 'patch',
    pattern: '/admin/products/:id/variants/:variantId',
    handler: ({ store, params, body }) => {
      const product = requireProduct(store, params.id)
      const variant = product.variants.find((entry) => entry.id === params.variantId)
      if (!variant) throw notFound(`No variant ${params.variantId} on this product`)
      Object.assign(variant, body || {})
      recalcProduct(product)
      return ok(variant)
    },
  },
  {
    method: 'delete',
    pattern: '/admin/products/:id/variants/:variantId',
    handler: ({ store, params }) => {
      const product = requireProduct(store, params.id)
      product.variants = product.variants.filter((entry) => entry.id !== params.variantId)
      recalcProduct(product)
      return ok({ deleted: true, id: params.variantId })
    },
  },
  {
    method: 'get',
    pattern: '/admin/categories',
    handler: ({ store }) => {
      const nodes = store.categories.map((category) => ({ ...category, children: [] }))
      const byId = new Map(nodes.map((node) => [node.id, node]))
      const roots = []
      for (const node of nodes) {
        if (node.parentId && byId.has(node.parentId)) byId.get(node.parentId).children.push(node)
        else roots.push(node)
      }
      return ok(roots)
    },
  },
  { method: 'get', pattern: '/admin/collections', handler: ({ store }) => ok(store.collections) },
]

/* ========================================================================== */
/* Inventory                                                                  */
/* ========================================================================== */

const inventoryRoutes = [
  {
    method: 'get',
    pattern: '/admin/inventory',
    handler: ({ store, query }) => {
      let rows = inventoryRows(store)
      if (query.q) rows = rows.filter((row) => matchesQuery([row.sku, row.productTitle, row.variantTitle], query.q))
      if (query.lowStock === 'out') rows = rows.filter((row) => row.status === 'out_of_stock')
      else if (isTruthyParam(query.lowStock)) rows = rows.filter((row) => row.status !== 'in_stock')
      if (query.status) rows = rows.filter((row) => row.status === query.status)
      rows.sort((a, b) => a.inventoryQuantity - b.inventoryQuantity || a.sku.localeCompare(b.sku))
      const page = paginate(rows, query, 50)
      return ok(page.rows, page.meta)
    },
  },
  {
    method: 'post',
    pattern: '/admin/inventory/adjust',
    handler: ({ store, body }) => {
      const adjustments = body?.adjustments || []
      if (!adjustments.length) throw badRequest('At least one adjustment is required')
      const applied = []
      for (const adjustment of adjustments) {
        const { product, variant } = findVariant(store, adjustment.variantId)
        if (!variant) throw notFound(`No variant ${adjustment.variantId}`)
        variant.inventoryQuantity = Math.max(0, (variant.inventoryQuantity || 0) + toNumber(adjustment.delta, 0))
        touch(product)
        applied.push({ variantId: variant.id, sku: variant.sku, inventoryQuantity: variant.inventoryQuantity })
        recordActivity(store, 'inventory.adjusted', 'variant', variant.id, {
          sku: variant.sku,
          delta: toNumber(adjustment.delta, 0),
          reason: adjustment.reason || '',
        })
      }
      return ok({ adjusted: applied.length, variants: applied })
    },
  },
  {
    method: 'patch',
    pattern: '/admin/inventory/:variantId',
    handler: ({ store, params, body }) => {
      const { product, variant } = findVariant(store, params.variantId)
      if (!variant) throw notFound(`No variant ${params.variantId}`)
      if (body?.inventoryQuantity !== undefined) {
        variant.inventoryQuantity = Math.max(0, toNumber(body.inventoryQuantity, 0))
      }
      if (body?.lowStockThreshold !== undefined) {
        variant.lowStockThreshold = Math.max(0, toNumber(body.lowStockThreshold, 0))
      }
      if (body?.allowBackorder !== undefined) variant.allowBackorder = !!body.allowBackorder
      touch(product)
      recordActivity(store, 'inventory.updated', 'variant', variant.id, {
        sku: variant.sku,
        inventoryQuantity: variant.inventoryQuantity,
      })
      const row = inventoryRows(store).find((entry) => entry.variantId === variant.id)
      return ok(row)
    },
  },
]

/* ========================================================================== */
/* Bulk import / export                                                       */
/* ========================================================================== */

const PRODUCT_CSV_COLUMNS = [
  'handle', 'title', 'subtitle', 'description', 'category', 'collections', 'status', 'tags',
  'material', 'care_instructions', 'fit_notes', 'option1_name', 'option1_value', 'option2_name',
  'option2_value', 'sku', 'price', 'compare_at_price', 'inventory_quantity', 'low_stock_threshold',
  'weight_grams', 'barcode', 'image_urls', 'seo_title', 'seo_description',
]
const INVENTORY_CSV_COLUMNS = ['sku', 'inventory_quantity', 'low_stock_threshold', 'allow_backorder']

const PRODUCT_REQUIRED = ['handle', 'title', 'sku', 'price']
const INVENTORY_REQUIRED = ['sku', 'inventory_quantity']

const TEMPLATE_ROWS = {
  products: [
    ['linen-shift-dress', 'Linen Shift Dress', 'Washed European linen', 'A clean shift in a linen washed until it feels lived in.', 'dresses', 'resort-26', 'draft', 'ss26|linen', '100% European linen, 190gsm', 'Machine wash cool.', 'True to size.', 'Size', 'S', 'Colour', 'Ivory', 'DYD-LSD-IVO-S', '11500', '13500', '12', '4', '340', '8901234567890', 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=80', 'Linen Shift Dress — Dayedes', 'A clean linen shift, cut in Mumbai.'],
    ['linen-shift-dress', '', '', '', '', '', '', '', '', '', '', 'Size', 'M', 'Colour', 'Ivory', 'DYD-LSD-IVO-M', '11500', '13500', '8', '4', '350', '8901234567891', '', '', ''],
    ['linen-shift-dress', '', '', '', '', '', '', '', '', '', '', 'Size', 'S', 'Colour', 'Sage', 'DYD-LSD-SAG-S', '11500', '', '5', '4', '340', '8901234567892', '', '', ''],
  ],
  inventory: [
    ['DYD-SCD-IND-S', '14', '4', 'false'],
    ['DYD-SWB-CHA-M', '6', '4', 'false'],
  ],
}

function templateCsv(type) {
  const columns = type === 'inventory' ? INVENTORY_CSV_COLUMNS : PRODUCT_CSV_COLUMNS
  const rows = TEMPLATE_ROWS[type === 'inventory' ? 'inventory' : 'products']
  const escape = (value) => (/[",\n\r]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value))
  return [columns.join(','), ...rows.map((row) => row.map(escape).join(','))].join('\r\n')
}

async function readCsvFromBody(body) {
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    const file = body.get('file')
    const type = String(body.get('type') || 'products')
    let mapping = null
    const rawMapping = body.get('mapping')
    if (rawMapping) {
      try {
        mapping = JSON.parse(rawMapping)
      } catch {
        mapping = null
      }
    }
    if (!file || typeof file.text !== 'function') throw badRequest('A CSV file is required')
    return { text: await file.text(), type, mapping, filename: file.name || 'import.csv' }
  }
  throw badRequest('The import preview expects a multipart form with a `file` field')
}

/** Maps a raw CSV row onto canonical column names using the wizard's mapping. */
function mapRow(headers, row, columns, mapping) {
  const indexOf = new Map(headers.map((header, index) => [header, index]))
  const out = {}
  for (const column of columns) {
    const source = mapping?.[column] || (indexOf.has(column) ? column : '')
    const index = source ? indexOf.get(source) : undefined
    out[column] = index === undefined ? '' : String(row[index] ?? '').trim()
  }
  return out
}

function validateProductRow(record, rowNumber, seenSkus, store) {
  const errors = []
  for (const column of PRODUCT_REQUIRED) {
    // Variant rows repeat the handle and omit product-level fields, so only
    // `title` is exempt when the handle has already been seen in this file.
    if (column === 'title' && record.__isVariantRow) continue
    if (!record[column]) errors.push({ row: rowNumber, field: column, message: `${column} is required` })
  }
  const price = Number(String(record.price).replace(/[^0-9.-]/g, ''))
  if (record.price && (!Number.isFinite(price) || price <= 0)) {
    errors.push({ row: rowNumber, field: 'price', message: 'Price must be a positive number, in rupees' })
  }
  if (record.compare_at_price) {
    const compare = Number(String(record.compare_at_price).replace(/[^0-9.-]/g, ''))
    if (!Number.isFinite(compare) || compare < 0) {
      errors.push({ row: rowNumber, field: 'compare_at_price', message: 'Compare-at price must be a number' })
    }
  }
  if (record.status && !['draft', 'published', 'archived'].includes(record.status)) {
    errors.push({ row: rowNumber, field: 'status', message: 'Status must be draft, published or archived' })
  }
  if (record.inventory_quantity) {
    const quantity = Number(record.inventory_quantity)
    if (!Number.isInteger(quantity) || quantity < 0) {
      errors.push({ row: rowNumber, field: 'inventory_quantity', message: 'Inventory must be a whole number of zero or more' })
    }
  }
  if (record.sku) {
    if (seenSkus.has(record.sku)) {
      errors.push({ row: rowNumber, field: 'sku', message: `Duplicate SKU "${record.sku}" — it appears earlier in this file` })
    }
    seenSkus.add(record.sku)
  }
  if (record.category) {
    const known = store.categories.some(
      (category) => category.slug === record.category || category.name.toLowerCase() === record.category.toLowerCase(),
    )
    if (!known) {
      errors.push({
        row: rowNumber,
        field: 'category',
        message: `Unknown category "${record.category}" — use a category slug from the catalogue (dresses, tailoring, blazers-jackets, trousers, knitwear, outerwear)`,
      })
    }
  }
  return errors
}

function validateInventoryRow(record, rowNumber, knownSkus) {
  const errors = []
  for (const column of INVENTORY_REQUIRED) {
    if (!record[column]) errors.push({ row: rowNumber, field: column, message: `${column} is required` })
  }
  if (record.sku && !knownSkus.has(record.sku)) {
    errors.push({ row: rowNumber, field: 'sku', message: `No variant with SKU "${record.sku}" — inventory imports can only update existing variants` })
  }
  if (record.inventory_quantity) {
    const quantity = Number(record.inventory_quantity)
    if (!Number.isInteger(quantity) || quantity < 0) {
      errors.push({ row: rowNumber, field: 'inventory_quantity', message: 'Inventory must be a whole number of zero or more' })
    }
  }
  return errors
}

function buildPreview({ text, type, mapping, filename, store }) {
  const parsed = parseCSV(text, { maxRows: 5000 })
  if (!parsed.headers.length) throw badRequest('That file has no header row')
  const isInventory = type === 'inventory'
  const columns = isInventory ? INVENTORY_CSV_COLUMNS : PRODUCT_CSV_COLUMNS
  const required = isInventory ? INVENTORY_REQUIRED : PRODUCT_REQUIRED

  const resolvedMapping = {}
  const normalise = (value) => String(value).toLowerCase().replace(/[^a-z0-9]/g, '')
  for (const column of columns) {
    const explicit = mapping?.[column]
    if (explicit && parsed.headers.includes(explicit)) {
      resolvedMapping[column] = explicit
      continue
    }
    const match = parsed.headers.find((header) => normalise(header) === normalise(column))
    resolvedMapping[column] = match || ''
  }
  const missing = required.filter((column) => !resolvedMapping[column])
  if (missing.length) {
    throw badRequest(
      `Map the required column(s): ${missing.join(', ')}`,
      missing.map((column) => ({ field: column, message: 'No source column mapped' })),
    )
  }

  const errors = []
  const records = []
  const seenSkus = new Set()
  const seenHandles = new Set()
  const knownSkus = new Set(inventoryRows(store).map((row) => row.sku))

  parsed.rows.forEach((row, index) => {
    const rowNumber = index + 2
    const record = mapRow(parsed.headers, row, columns, resolvedMapping)
    const isBlank = Object.values(record).every((value) => value === '')
    record.__row = rowNumber
    record.__blank = isBlank
    if (isBlank) {
      records.push(record)
      return
    }
    if (!isInventory) {
      record.__isVariantRow = !!record.handle && seenHandles.has(record.handle)
      if (record.handle) seenHandles.add(record.handle)
    }
    const rowErrors = isInventory
      ? validateInventoryRow(record, rowNumber, knownSkus)
      : validateProductRow(record, rowNumber, seenSkus, store)
    record.__errors = rowErrors
    errors.push(...rowErrors)
    records.push(record)
  })

  const summary = { create: 0, update: 0, skip: 0, error: 0 }
  for (const record of records) {
    if (record.__blank) {
      summary.skip += 1
      record.__action = 'skip'
      continue
    }
    if (record.__errors?.length) {
      summary.error += 1
      record.__action = 'error'
      continue
    }
    if (isInventory) {
      summary.update += 1
      record.__action = 'update'
      continue
    }
    const exists = store.products.some(
      (product) => product.handle === record.handle || product.slug === record.handle,
    )
    record.__action = exists ? 'update' : 'create'
    summary[record.__action] += 1
  }

  const importId = nextId('imp')
  const usedColumns = columns.filter((column) => resolvedMapping[column])
  const sample = records.slice(0, 10).map((record) => {
    const out = { __row: record.__row }
    for (const column of usedColumns) out[column] = record[column]
    return out
  })

  store.imports.set(importId, { type, filename, records, mapping: resolvedMapping, columns: usedColumns, createdAt: iso(Date.now()) })

  return {
    importId,
    type,
    filename,
    totalRows: records.length,
    columns: usedColumns,
    mapping: resolvedMapping,
    sample,
    errors: errors.slice(0, 200),
    summary,
  }
}

function toPaise(value) {
  const number = Number(String(value).replace(/[^0-9.-]/g, ''))
  return Number.isFinite(number) ? Math.round(number * 100) : 0
}

function splitList(value) {
  return String(value || '')
    .split(/[|,]/)
    .map((entry) => entry.trim())
    .filter(Boolean)
}

function commitProductImport(store, job) {
  const result = { created: 0, updated: 0, skipped: 0, failed: 0, errors: [] }
  const groups = new Map()
  for (const record of job.records) {
    if (record.__blank) {
      result.skipped += 1
      continue
    }
    if (record.__errors?.length) {
      result.failed += 1
      result.errors.push(...record.__errors)
      continue
    }
    if (!groups.has(record.handle)) groups.set(record.handle, [])
    groups.get(record.handle).push(record)
  }

  for (const [handle, rows] of groups) {
    const head = rows[0]
    let product = store.products.find((entry) => entry.handle === handle || entry.slug === handle)
    const isNew = !product
    if (isNew) {
      product = blankProduct()
      product.slug = slugify(handle)
      product.handle = product.slug
      store.products.unshift(product)
    }

    const category = store.categories.find(
      (entry) => entry.slug === head.category || entry.name.toLowerCase() === String(head.category).toLowerCase(),
    )
    const collections = store.collections.filter((entry) => splitList(head.collections).includes(entry.slug))
    const optionNames = [head.option1_name, head.option2_name].filter(Boolean)

    const variants = rows.map((row) => {
      const options = {}
      if (row.option1_name) options[row.option1_name] = row.option1_value
      if (row.option2_name) options[row.option2_name] = row.option2_value
      const existing = (product.variants || []).find((variant) => variant.sku === row.sku)
      return {
        id: existing?.id || nextId('var'),
        sku: row.sku,
        title: Object.values(options).filter(Boolean).join(' / ') || row.sku,
        options,
        price: toPaise(row.price || head.price),
        compareAtPrice: row.compare_at_price ? toPaise(row.compare_at_price) : null,
        inventoryQuantity: toNumber(row.inventory_quantity, 0),
        reserved: existing?.reserved || 0,
        incoming: existing?.incoming || 0,
        lowStockThreshold: toNumber(row.low_stock_threshold, 4),
        allowBackorder: false,
        weightGrams: toNumber(row.weight_grams, 0),
        barcode: row.barcode || '',
        image: null,
      }
    })

    const imageUrls = splitList(head.image_urls)
    applyProductPayload(store, product, {
      title: head.title || product.title || handle,
      subtitle: head.subtitle || product.subtitle,
      description: head.description || product.description,
      status: head.status || product.status || 'draft',
      tags: head.tags ? splitList(head.tags) : product.tags,
      material: head.material || product.material,
      careInstructions: head.care_instructions || product.careInstructions,
      fitNotes: head.fit_notes || product.fitNotes,
      categoryId: category ? category.id : product.categoryId,
      collectionIds: collections.length ? collections.map((entry) => entry.id) : (product.collections || []).map((entry) => entry.id),
      seo: { title: head.seo_title || product.seo?.title || '', description: head.seo_description || product.seo?.description || '' },
      options: optionNames.map((name, index) => ({
        name,
        values: [...new Set(rows.map((row) => (index === 0 ? row.option1_value : row.option2_value)).filter(Boolean))],
      })),
      variants,
      images: imageUrls.length
        ? imageUrls.map((url, index) => ({ url, alt: head.title || handle, isPrimary: index === 0 }))
        : product.images,
    })

    if (isNew) result.created += rows.length
    else result.updated += rows.length
  }
  return result
}

function commitInventoryImport(store, job) {
  const result = { created: 0, updated: 0, skipped: 0, failed: 0, errors: [] }
  const rows = inventoryRows(store)
  for (const record of job.records) {
    if (record.__blank) {
      result.skipped += 1
      continue
    }
    if (record.__errors?.length) {
      result.failed += 1
      result.errors.push(...record.__errors)
      continue
    }
    const row = rows.find((entry) => entry.sku === record.sku)
    const { product, variant } = findVariant(store, row?.variantId)
    if (!variant) {
      result.failed += 1
      result.errors.push({ row: record.__row, field: 'sku', message: `No variant with SKU "${record.sku}"` })
      continue
    }
    variant.inventoryQuantity = toNumber(record.inventory_quantity, variant.inventoryQuantity)
    if (record.low_stock_threshold) variant.lowStockThreshold = toNumber(record.low_stock_threshold, variant.lowStockThreshold)
    if (record.allow_backorder) variant.allowBackorder = isTruthyParam(record.allow_backorder)
    touch(product)
    result.updated += 1
  }
  return result
}

const importRoutes = [
  {
    method: 'get',
    pattern: '/admin/import/template',
    handler: ({ query }) => {
      const type = query.type === 'inventory' ? 'inventory' : 'products'
      return { blob: csvBlob(templateCsv(type)), filename: `dayedes-${type}-template.csv` }
    },
  },
  {
    method: 'post',
    pattern: '/admin/import/preview',
    handler: async ({ store, body }) => {
      const { text, type, mapping, filename } = await readCsvFromBody(body)
      return ok(buildPreview({ text, type, mapping, filename, store }))
    },
  },
  {
    method: 'post',
    pattern: '/admin/import/commit',
    handler: ({ store, body }) => {
      const job = store.imports.get(body?.importId)
      if (!job) throw notFound(`Import ${body?.importId} has expired — re-run the validation step`)
      const result = job.type === 'inventory' ? commitInventoryImport(store, job) : commitProductImport(store, job)
      store.imports.delete(body.importId)
      store.importJobs.unshift({
        id: body.importId,
        type: job.type,
        filename: job.filename,
        status: result.failed ? 'completed_with_errors' : 'completed',
        totals: { created: result.created, updated: result.updated, skipped: result.skipped, failed: result.failed },
        createdBy: { id: store.session.user.id, name: `${store.session.user.firstName} ${store.session.user.lastName}` },
        createdAt: iso(Date.now()),
      })
      recordActivity(store, 'import.committed', 'import', body.importId, {
        created: result.created,
        updated: result.updated,
        failed: result.failed,
      })
      return ok(result)
    },
  },
  { method: 'get', pattern: '/admin/import/jobs', handler: ({ store }) => ok(store.importJobs) },
]

/* ========================================================================== */
/* Export                                                                     */
/* ========================================================================== */

function exportCsv(store, type) {
  if (type === 'inventory') {
    return toCSV(
      [
        { key: 'sku', label: 'sku' },
        { key: 'productTitle', label: 'product' },
        { key: 'variantTitle', label: 'variant' },
        { key: 'inventoryQuantity', label: 'inventory_quantity' },
        { key: 'lowStockThreshold', label: 'low_stock_threshold' },
        { key: 'allowBackorder', label: 'allow_backorder' },
      ],
      inventoryRows(store),
    )
  }
  if (type === 'orders') {
    return toCSV(
      [
        { key: 'orderNumber', label: 'order_number' },
        { key: 'placedAt', label: 'placed_at' },
        { key: 'email', label: 'email' },
        { key: 'status', label: 'status' },
        { key: 'paymentStatus', label: 'payment_status' },
        { key: 'fulfillmentStatus', label: 'fulfillment_status' },
        { key: 'subtotal', label: 'subtotal_paise' },
        { key: 'discountTotal', label: 'discount_paise' },
        { key: 'shippingTotal', label: 'shipping_paise' },
        { key: 'taxTotal', label: 'tax_paise' },
        { key: 'total', label: 'total_paise' },
      ],
      store.orders,
    )
  }
  if (type === 'customers') {
    return toCSV(
      [
        { key: 'firstName', label: 'first_name' },
        { key: 'lastName', label: 'last_name' },
        { key: 'email', label: 'email' },
        { key: 'company', label: 'company' },
        { key: 'status', label: 'status' },
        { key: 'createdAt', label: 'registered_at' },
        { label: 'orders', value: (row) => customerStats(store, row.id).ordersCount },
        { label: 'lifetime_value_paise', value: (row) => customerStats(store, row.id).lifetimeValue },
      ],
      store.customers,
    )
  }
  // products — the same shape the import wizard accepts, so it round-trips.
  const rows = []
  for (const product of store.products) {
    product.variants.forEach((variant, index) => {
      rows.push({
        handle: product.handle,
        title: index === 0 ? product.title : '',
        subtitle: index === 0 ? product.subtitle : '',
        description: index === 0 ? product.description : '',
        category: index === 0 ? product.category?.slug || '' : '',
        collections: index === 0 ? product.collections.map((entry) => entry.slug).join('|') : '',
        status: index === 0 ? product.status : '',
        tags: index === 0 ? (product.tags || []).join('|') : '',
        material: index === 0 ? product.material : '',
        care_instructions: index === 0 ? product.careInstructions : '',
        fit_notes: index === 0 ? product.fitNotes : '',
        option1_name: 'Size',
        option1_value: variant.options?.Size || '',
        option2_name: 'Colour',
        option2_value: variant.options?.Colour || '',
        sku: variant.sku,
        price: (variant.price / 100).toFixed(2),
        compare_at_price: variant.compareAtPrice ? (variant.compareAtPrice / 100).toFixed(2) : '',
        inventory_quantity: variant.inventoryQuantity,
        low_stock_threshold: variant.lowStockThreshold,
        weight_grams: variant.weightGrams,
        barcode: variant.barcode,
        image_urls: index === 0 ? product.images.map((image) => image.url).join('|') : '',
        seo_title: index === 0 ? product.seo?.title || '' : '',
        seo_description: index === 0 ? product.seo?.description || '' : '',
      })
    })
  }
  return toCSV(PRODUCT_CSV_COLUMNS.map((key) => ({ key, label: key })), rows)
}

const exportRoutes = [
  {
    method: 'get',
    pattern: '/admin/export',
    handler: ({ store, query }) => {
      const type = ['products', 'inventory', 'orders', 'customers'].includes(query.type)
        ? query.type
        : 'products'
      return { blob: csvBlob(exportCsv(store, type)), filename: `dayedes-${type}.csv` }
    },
  },
]

/* ========================================================================== */
/* Uploads & media                                                            */
/* ========================================================================== */

const uploadRoutes = [
  {
    method: 'post',
    pattern: '/admin/uploads/presign',
    handler: ({ store, body }) => {
      const folder = body?.folder || 'products'
      const files = body?.files || []
      if (!files.length) throw badRequest('At least one file is required')
      return ok(
        files.map((file, index) => {
          const safeName = slugify(String(file.filename || `upload-${index}`).replace(/\.[a-z0-9]+$/i, ''))
          const key = `${folder}/${Date.now().toString(36)}-${safeName || 'image'}.jpg`
          // Demo uploads resolve to a real, stable image so the gallery and the
          // media library have something to show.
          const publicUrl = img(key.length + index * 7, 1400)
          store.uploads.set(key, {
            key,
            publicUrl,
            filename: file.filename || `${safeName}.jpg`,
            size: file.size || 0,
            contentType: file.contentType || 'image/jpeg',
            folder,
          })
          return { key, uploadUrl: `${DEMO_UPLOAD_ORIGIN}${DEMO_UPLOAD_PATH}/${key}`, publicUrl, fields: null }
        }),
      )
    },
  },
  {
    method: 'put',
    pattern: `${DEMO_UPLOAD_PATH}/*`,
    handler: ({ store, params, body }) => {
      const key = params.wildcard
      const pending = store.uploads.get(key) || {
        key,
        publicUrl: img(key.length, 1400),
        filename: key.split('/').pop(),
        size: 0,
        contentType: 'image/jpeg',
      }
      const size = body && typeof body.size === 'number' ? body.size : pending.size
      const entry = {
        key: pending.key,
        url: pending.publicUrl,
        filename: pending.filename,
        size,
        contentType: pending.contentType,
        createdAt: iso(Date.now()),
      }
      store.media = [entry, ...store.media.filter((item) => item.key !== entry.key)]
      store.uploads.delete(key)
      recordActivity(store, 'media.uploaded', 'media', entry.key, { filename: entry.filename, size })
      return ok({ uploaded: true, key: entry.key })
    },
  },
  {
    method: 'post',
    pattern: '/admin/uploads/direct',
    handler: async ({ store, body }) => {
      if (!(typeof FormData !== 'undefined' && body instanceof FormData)) {
        throw badRequest('The direct upload expects a multipart form with a `file` field')
      }
      const file = body.get('file')
      const folder = String(body.get('folder') || 'products')
      if (!file) throw badRequest('A file is required')
      const key = `${folder}/${Date.now().toString(36)}-${slugify(String(file.name || 'image').replace(/\.[a-z0-9]+$/i, ''))}.jpg`
      const entry = {
        key,
        url: img(key.length, 1400),
        filename: file.name || 'image.jpg',
        size: file.size || 0,
        contentType: file.type || 'image/jpeg',
        createdAt: iso(Date.now()),
      }
      store.media = [entry, ...store.media]
      recordActivity(store, 'media.uploaded', 'media', entry.key, { filename: entry.filename })
      return ok([entry])
    },
  },
  {
    method: 'post',
    pattern: '/admin/uploads/confirm',
    handler: ({ store, body }) => {
      const entry = store.media.find((item) => item.key === body?.key)
      if (!entry) throw notFound(`No media with key ${body?.key}`)
      return ok(entry)
    },
  },
  {
    method: 'get',
    pattern: '/admin/uploads/media',
    handler: ({ store, query }) => {
      let rows = store.media.slice()
      if (query.q) rows = rows.filter((item) => matchesQuery([item.filename, item.key], query.q))
      const page = paginate(rows, query, 40)
      return ok(page.rows, page.meta)
    },
  },
  {
    method: 'delete',
    pattern: '/admin/uploads',
    handler: ({ store, body }) => {
      const key = body?.key
      const before = store.media.length
      store.media = store.media.filter((item) => item.key !== key)
      if (store.media.length === before) throw notFound(`No media with key ${key}`)
      recordActivity(store, 'media.deleted', 'media', key, null)
      return ok({ deleted: true, key })
    },
  },
]

/* ========================================================================== */
/* Orders                                                                     */
/* ========================================================================== */

function requireOrder(store, id) {
  const order = store.orders.find((entry) => entry.id === id || entry.orderNumber === id)
  if (!order) throw notFound(`No order with id ${id}`)
  return order
}

const orderRoutes = [
  {
    method: 'get',
    pattern: '/admin/orders',
    handler: ({ store, query }) => {
      let rows = store.orders.slice()
      if (query.q) {
        rows = rows.filter((order) => matchesQuery([order.orderNumber, order.email, order.customerName], query.q))
      }
      if (query.status) rows = rows.filter((order) => order.status === query.status)
      if (query.paymentStatus) rows = rows.filter((order) => order.paymentStatus === query.paymentStatus)
      if (query.fulfillmentStatus) {
        rows = rows.filter((order) => order.fulfillmentStatus === query.fulfillmentStatus)
      }
      if (query.from || query.to) {
        rows = rows.filter((order) =>
          withinRange(
            order.placedAt,
            query.from ? startOfDay(query.from) : null,
            query.to ? endOfDay(query.to) : null,
          ),
        )
      }
      if (query.minTotal) rows = rows.filter((order) => order.total >= toNumber(query.minTotal, 0))
      if (query.maxTotal) rows = rows.filter((order) => order.total <= toNumber(query.maxTotal, Infinity))
      rows.sort((a, b) => new Date(b.placedAt) - new Date(a.placedAt))
      const page = paginate(rows, query, 20)
      return ok(page.rows, page.meta)
    },
  },
  {
    method: 'get',
    pattern: '/admin/orders/:id',
    handler: ({ store, params }) => ok(requireOrder(store, params.id)),
  },
  {
    method: 'get',
    pattern: '/admin/orders/:id/invoice',
    handler: ({ store, params }) => {
      const order = requireOrder(store, params.id)
      return ok({
        order,
        invoiceNumber: `INV-${order.orderNumber.replace('DYD-', '')}`,
        issuedAt: order.placedAt,
        seller: {
          name: store.settings.legalEntityName,
          addressLines: store.settings.addressLines,
          gstin: store.settings.gstin,
          cin: store.settings.cin,
        },
      })
    },
  },
  {
    method: 'patch',
    pattern: '/admin/orders/:id/status',
    handler: ({ store, params, body }) => {
      const order = requireOrder(store, params.id)
      const status = body?.status
      if (!status) throw badRequest('A status is required', [{ field: 'status', message: 'Required' }])
      const previous = order.status
      order.status = status
      if (status === 'cancelled' && order.paymentStatus === 'unpaid') order.paymentStatus = 'failed'
      if (status === 'delivered') order.fulfillmentStatus = 'fulfilled'
      pushTimeline(order, 'status', `Status changed from ${previous} to ${status}${body?.note ? ` — ${body.note}` : ''}`)
      recordActivity(store, 'order.status_changed', 'order', order.id, { from: previous, to: status })
      return ok(order)
    },
  },
  {
    method: 'patch',
    pattern: '/admin/orders/:id/fulfillment',
    handler: ({ store, params, body }) => {
      const order = requireOrder(store, params.id)
      if (body?.fulfillmentStatus) order.fulfillmentStatus = body.fulfillmentStatus
      if (body?.trackingNumber !== undefined) order.trackingNumber = body.trackingNumber
      if (body?.carrier !== undefined) order.carrier = body.carrier
      if (body?.trackingUrl !== undefined) order.trackingUrl = body.trackingUrl
      if (order.fulfillmentStatus === 'fulfilled' && order.status === 'processing') order.status = 'shipped'
      pushTimeline(
        order,
        'fulfilment',
        `Fulfilment set to ${order.fulfillmentStatus}${order.carrier ? ` · ${order.carrier}` : ''}${order.trackingNumber ? ` · ${order.trackingNumber}` : ''}`,
      )
      recordActivity(store, 'order.fulfilment_updated', 'order', order.id, {
        fulfillmentStatus: order.fulfillmentStatus,
        carrier: order.carrier,
      })
      return ok(order)
    },
  },
  {
    method: 'post',
    pattern: '/admin/orders/:id/refund',
    handler: ({ store, params, body }) => {
      const order = requireOrder(store, params.id)
      const amount = toNumber(body?.amount, 0)
      if (amount <= 0) throw badRequest('A refund amount is required', [{ field: 'amount', message: 'Must be greater than zero' }])
      if (amount > order.total) throw badRequest('The refund cannot exceed the order total', [{ field: 'amount', message: 'Above the order total' }])
      if (!body?.reason) throw badRequest('A reason is required', [{ field: 'reason', message: 'Required' }])
      const refunded = (order.refunds || []).reduce((sum, refund) => sum + refund.amount, 0) + amount
      order.refunds = [
        ...(order.refunds || []),
        { id: nextId('ref'), amount, reason: body.reason, at: iso(Date.now()), by: 'Aarav Shah' },
      ]
      order.paymentStatus = refunded >= order.total ? 'refunded' : 'partially_refunded'
      if (refunded >= order.total) order.status = 'refunded'
      pushTimeline(order, 'refund', `Refund of ₹${Math.round(amount / 100).toLocaleString('en-IN')} — ${body.reason}`)
      recordActivity(store, 'order.refunded', 'order', order.id, { amount, reason: body.reason })
      return ok(order)
    },
  },
  {
    method: 'post',
    pattern: '/admin/orders/:id/note',
    handler: ({ store, params, body }) => {
      const order = requireOrder(store, params.id)
      if (!body?.message) throw badRequest('A message is required', [{ field: 'message', message: 'Required' }])
      order.notes = [...(order.notes || []), { id: nextId('note'), message: body.message, at: iso(Date.now()) }]
      pushTimeline(order, 'note', `Internal note — ${body.message}`)
      recordActivity(store, 'order.note_added', 'order', order.id, { message: body.message })
      return ok(order)
    },
  },
]

/* ========================================================================== */
/* Customers & approvals                                                      */
/* ========================================================================== */

function requireCustomer(store, id) {
  const customer = store.customers.find((entry) => entry.id === id)
  if (!customer) throw notFound(`No customer with id ${id}`)
  return customer
}

function customerRow(store, customer) {
  return { ...customer, ...customerStats(store, customer.id) }
}

function moderate(store, customer, status, extra = {}) {
  customer.status = status
  if (status === 'approved') {
    customer.approvedAt = iso(Date.now())
    customer.rejectionReason = null
  }
  if (status === 'rejected') customer.rejectionReason = extra.reason || 'No reason given'
  recordActivity(store, `customer.${status}`, 'customer', customer.id, { email: customer.email, ...extra })
  return customerRow(store, customer)
}

const customerRoutes = [
  {
    method: 'get',
    pattern: '/admin/customers',
    handler: ({ store, query }) => {
      let rows = store.customers.slice()
      if (query.status) rows = rows.filter((customer) => customer.status === query.status)
      if (query.q) {
        rows = rows.filter((customer) =>
          matchesQuery(
            [customer.firstName, customer.lastName, customer.email, customer.company, `${customer.firstName} ${customer.lastName}`],
            query.q,
          ),
        )
      }
      rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      const page = paginate(rows.map((customer) => customerRow(store, customer)), query, 20)
      return ok(page.rows, page.meta)
    },
  },
  {
    method: 'post',
    pattern: '/admin/customers/bulk-approve',
    handler: ({ store, body }) => {
      const ids = body?.ids || []
      if (!ids.length) throw badRequest('Select at least one customer')
      let approved = 0
      for (const id of ids) {
        const customer = store.customers.find((entry) => entry.id === id)
        if (!customer) continue
        moderate(store, customer, 'approved')
        approved += 1
      }
      return ok({ approved, ids })
    },
  },
  {
    method: 'get',
    pattern: '/admin/customers/:id',
    handler: ({ store, params }) => {
      const customer = requireCustomer(store, params.id)
      const orders = store.orders
        .filter((order) => order.userId === customer.id)
        .sort((a, b) => new Date(b.placedAt) - new Date(a.placedAt))
      return ok({ ...customerRow(store, customer), orders })
    },
  },
  {
    method: 'patch',
    pattern: '/admin/customers/:id',
    handler: ({ store, params, body }) => {
      const customer = requireCustomer(store, params.id)
      if (body?.tags !== undefined) customer.tags = body.tags
      if (body?.internalNotes !== undefined) customer.internalNotes = body.internalNotes
      if (body?.customerGroup !== undefined) customer.customerGroup = body.customerGroup
      recordActivity(store, 'customer.updated', 'customer', customer.id, { email: customer.email })
      return ok(customerRow(store, customer))
    },
  },
  {
    method: 'post',
    pattern: '/admin/customers/:id/approve',
    handler: ({ store, params, body }) =>
      ok(moderate(store, requireCustomer(store, params.id), 'approved', body?.note ? { note: body.note } : {})),
  },
  {
    method: 'post',
    pattern: '/admin/customers/:id/reject',
    handler: ({ store, params, body }) => {
      if (!body?.reason) throw badRequest('A reason is required', [{ field: 'reason', message: 'Required' }])
      return ok(moderate(store, requireCustomer(store, params.id), 'rejected', { reason: body.reason }))
    },
  },
  {
    method: 'post',
    pattern: '/admin/customers/:id/suspend',
    handler: ({ store, params }) => ok(moderate(store, requireCustomer(store, params.id), 'suspended')),
  },
  {
    method: 'post',
    pattern: '/admin/customers/:id/reinstate',
    handler: ({ store, params }) => ok(moderate(store, requireCustomer(store, params.id), 'approved')),
  },
]

/* ========================================================================== */
/* Discounts                                                                  */
/* ========================================================================== */

const discountRoutes = [
  {
    method: 'get',
    pattern: '/admin/discounts',
    handler: ({ store, query }) => {
      let rows = store.discounts.slice()
      if (query.q) rows = rows.filter((discount) => matchesQuery([discount.code, discount.description], query.q))
      if (query.isActive !== undefined && query.isActive !== '') {
        const wanted = isTruthyParam(query.isActive)
        rows = rows.filter((discount) => !!discount.isActive === wanted)
      }
      rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      const page = paginate(rows, query, 20)
      return ok(page.rows, page.meta)
    },
  },
  {
    method: 'post',
    pattern: '/admin/discounts',
    handler: ({ store, body }) => {
      if (!body?.code) throw badRequest('A code is required', [{ field: 'code', message: 'Required' }])
      const code = String(body.code).toUpperCase()
      if (store.discounts.some((discount) => discount.code === code)) {
        throw conflict(`The code ${code} already exists`)
      }
      const discount = {
        id: nextId('dsc'),
        usageCount: 0,
        description: '',
        appliesTo: { type: 'all', ids: [] },
        ...body,
        code,
        createdAt: iso(Date.now()),
        updatedAt: iso(Date.now()),
      }
      store.discounts.unshift(discount)
      recordActivity(store, 'discount.created', 'discount', discount.id, { code })
      return created(discount)
    },
  },
  {
    method: 'get',
    pattern: '/admin/discounts/:id',
    handler: ({ store, params }) => {
      const discount = store.discounts.find((entry) => entry.id === params.id)
      if (!discount) throw notFound(`No discount with id ${params.id}`)
      return ok(discount)
    },
  },
  {
    method: 'patch',
    pattern: '/admin/discounts/:id',
    handler: ({ store, params, body }) => {
      const discount = store.discounts.find((entry) => entry.id === params.id)
      if (!discount) throw notFound(`No discount with id ${params.id}`)
      Object.assign(discount, body || {})
      if (body?.code) discount.code = String(body.code).toUpperCase()
      touch(discount)
      recordActivity(store, 'discount.updated', 'discount', discount.id, { code: discount.code })
      return ok(discount)
    },
  },
  {
    method: 'delete',
    pattern: '/admin/discounts/:id',
    handler: ({ store, params }) => {
      const before = store.discounts.length
      store.discounts = store.discounts.filter((entry) => entry.id !== params.id)
      if (store.discounts.length === before) throw notFound(`No discount with id ${params.id}`)
      recordActivity(store, 'discount.deleted', 'discount', params.id, null)
      return ok({ deleted: true, id: params.id })
    },
  },
]

/* ========================================================================== */
/* Users & roles                                                              */
/* ========================================================================== */

const userRoutes = [
  {
    method: 'get',
    pattern: '/admin/roles',
    handler: () => ok({ roles: ROLE_DEFINITIONS, permissions: PERMISSIONS }),
  },
  {
    method: 'get',
    pattern: '/admin/users',
    handler: ({ store, query }) => {
      let rows = store.staff.slice()
      if (query.q) {
        rows = rows.filter((user) => matchesQuery([user.firstName, user.lastName, user.email], query.q))
      }
      if (query.role) rows = rows.filter((user) => user.role === query.role)
      const page = paginate(rows, query, 20)
      return ok(page.rows, page.meta)
    },
  },
  {
    method: 'post',
    pattern: '/admin/users',
    handler: ({ store, body }) => {
      if (!body?.email) throw badRequest('Email is required', [{ field: 'email', message: 'Required' }])
      if (store.staff.some((user) => user.email === body.email)) {
        throw conflict(`${body.email} already has a staff account`)
      }
      const user = {
        id: nextId('usr'),
        firstName: '',
        lastName: '',
        phone: '',
        company: '',
        role: 'staff',
        status: 'approved',
        permissions: [],
        addresses: [],
        defaultAddressId: null,
        approvedAt: iso(Date.now()),
        rejectionReason: null,
        createdAt: iso(Date.now()),
        lastLoginAt: null,
        ...body,
      }
      delete user.password
      if (user.role === 'admin' || user.role === 'superadmin') user.permissions = PERMISSION_KEYS.slice()
      store.staff.push(user)
      recordActivity(store, 'user.created', 'user', user.id, { email: user.email, role: user.role })
      return created(user)
    },
  },
  {
    method: 'patch',
    pattern: '/admin/users/:id',
    handler: ({ store, params, body }) => {
      const user = store.staff.find((entry) => entry.id === params.id)
      if (!user) throw notFound(`No staff account with id ${params.id}`)
      const patch = { ...(body || {}) }
      delete patch.password
      Object.assign(user, patch)
      if (user.role === 'admin' || user.role === 'superadmin') user.permissions = PERMISSION_KEYS.slice()
      recordActivity(store, 'user.updated', 'user', user.id, { email: user.email, role: user.role })
      return ok(user)
    },
  },
  {
    method: 'delete',
    pattern: '/admin/users/:id',
    handler: ({ store, params }) => {
      if (params.id === store.session.user.id) {
        throw badRequest('You cannot remove the account you are signed in with')
      }
      const before = store.staff.length
      store.staff = store.staff.filter((entry) => entry.id !== params.id)
      if (store.staff.length === before) throw notFound(`No staff account with id ${params.id}`)
      recordActivity(store, 'user.deleted', 'user', params.id, null)
      return ok({ deleted: true, id: params.id })
    },
  },
]

/* ========================================================================== */
/* Reports                                                                    */
/* ========================================================================== */

const money = (key, label) => ({ key, label, type: 'money' })
const number = (key, label) => ({ key, label, type: 'number' })
const text = (key, label) => ({ key, label, type: 'text' })
const dateCol = (key, label) => ({ key, label, type: 'date' })
const percent = (key, label) => ({ key, label, type: 'percent' })

function parseRange(query) {
  const to = endOfDay(query.to ? new Date(query.to) : new Date())
  const from = startOfDay(query.from ? new Date(query.from) : new Date(to.getTime() - 29 * DAY))
  const allowed = ['day', 'week', 'month']
  return { from, to, groupBy: allowed.includes(query.groupBy) ? query.groupBy : 'day' }
}

const REPORT_DEFINITIONS = {
  sales: {
    label: 'Sales',
    description: 'Revenue, orders and average order value over time.',
    groupBy: true,
    columns: [
      dateCol('date', 'Date'), number('orders', 'Orders'), number('units', 'Units'),
      money('grossSales', 'Gross sales'), money('discounts', 'Discounts'), money('shipping', 'Shipping'),
      money('tax', 'Tax'), money('netSales', 'Net sales'), money('aov', 'Average order value'),
    ],
    build(store, { from, to, groupBy }) {
      const buckets = new Map(
        seriesBuckets(from, to, groupBy).map((key) => [
          key,
          { date: key, orders: 0, units: 0, grossSales: 0, discounts: 0, shipping: 0, tax: 0, netSales: 0, aov: 0 },
        ]),
      )
      for (const order of revenueOrdersIn(store, from, to)) {
        const entry = buckets.get(bucketKey(order.placedAt, groupBy))
        if (!entry) continue
        entry.orders += 1
        entry.units += order.items.reduce((sum, item) => sum + item.quantity, 0)
        entry.grossSales += order.subtotal
        entry.discounts += order.discountTotal
        entry.shipping += order.shippingTotal
        entry.tax += order.taxTotal
        entry.netSales += order.total
      }
      const rows = [...buckets.values()].map((entry) => ({
        ...entry,
        aov: entry.orders ? Math.round(entry.netSales / entry.orders) : 0,
      }))
      const totals = rows.reduce(
        (acc, row) => ({
          orders: acc.orders + row.orders,
          units: acc.units + row.units,
          grossSales: acc.grossSales + row.grossSales,
          discounts: acc.discounts + row.discounts,
          shipping: acc.shipping + row.shipping,
          tax: acc.tax + row.tax,
          netSales: acc.netSales + row.netSales,
        }),
        { orders: 0, units: 0, grossSales: 0, discounts: 0, shipping: 0, tax: 0, netSales: 0 },
      )
      totals.aov = totals.orders ? Math.round(totals.netSales / totals.orders) : 0
      return {
        rows,
        totals,
        series: rows.map((row) => ({ date: row.date, revenue: row.netSales, orders: row.orders })),
      }
    },
  },

  products: {
    label: 'Product performance',
    description: 'Units sold, revenue and order count per product.',
    groupBy: false,
    columns: [
      text('title', 'Product'), text('sku', 'Primary SKU'), number('unitsSold', 'Units sold'),
      number('orders', 'Orders'), money('revenue', 'Revenue'), money('averagePrice', 'Average price'),
    ],
    build(store, { from, to }) {
      const byProduct = new Map()
      for (const order of revenueOrdersIn(store, from, to)) {
        for (const item of order.items) {
          const entry = byProduct.get(item.productId) || {
            productId: item.productId,
            title: item.title,
            sku: item.sku,
            thumbnail: item.thumbnail,
            unitsSold: 0,
            revenue: 0,
            orderIds: new Set(),
          }
          entry.unitsSold += item.quantity
          entry.revenue += item.lineTotal
          entry.orderIds.add(order.id)
          byProduct.set(item.productId, entry)
        }
      }
      const rows = [...byProduct.values()]
        .map((entry) => ({
          productId: entry.productId,
          title: entry.title,
          sku: entry.sku,
          thumbnail: entry.thumbnail,
          unitsSold: entry.unitsSold,
          revenue: entry.revenue,
          orders: entry.orderIds.size,
          averagePrice: entry.unitsSold ? Math.round(entry.revenue / entry.unitsSold) : 0,
        }))
        .sort((a, b) => b.revenue - a.revenue)
      const totals = rows.reduce(
        (acc, row) => ({
          unitsSold: acc.unitsSold + row.unitsSold,
          revenue: acc.revenue + row.revenue,
          orders: acc.orders + row.orders,
        }),
        { unitsSold: 0, revenue: 0, orders: 0 },
      )
      return { rows, totals, series: rows.slice(0, 10).map((row) => ({ label: row.title, value: row.revenue })) }
    },
  },

  inventory: {
    label: 'Inventory valuation',
    description: 'Stock on hand and retail value for every variant.',
    groupBy: false,
    columns: [
      text('productTitle', 'Product'), text('sku', 'SKU'), text('variantTitle', 'Variant'),
      number('inventoryQuantity', 'On hand'), number('lowStockThreshold', 'Low-stock at'),
      money('price', 'Price'), money('stockValue', 'Stock value'), text('status', 'Status'),
    ],
    build(store) {
      const rows = inventoryRows(store)
        .map((row) => ({ ...row, stockValue: row.inventoryQuantity * row.price }))
        .sort((a, b) => b.stockValue - a.stockValue)
      const totals = rows.reduce(
        (acc, row) => ({
          inventoryQuantity: acc.inventoryQuantity + row.inventoryQuantity,
          stockValue: acc.stockValue + row.stockValue,
        }),
        { inventoryQuantity: 0, stockValue: 0 },
      )
      return { rows, totals, series: [] }
    },
  },

  customers: {
    label: 'Customers',
    description: 'New registrations, spend and lifetime value.',
    groupBy: true,
    columns: [
      text('name', 'Customer'), text('email', 'Email'), text('status', 'Status'),
      number('orders', 'Orders'), money('lifetimeValue', 'Lifetime value'), money('aov', 'Average order value'),
      dateCol('lastOrderAt', 'Last order'), dateCol('createdAt', 'Registered'),
    ],
    build(store, { from, to, groupBy }) {
      const rows = store.customers
        .map((customer) => {
          const stats = customerStats(store, customer.id)
          return {
            customerId: customer.id,
            name: `${customer.firstName} ${customer.lastName}`,
            email: customer.email,
            status: customer.status,
            orders: stats.ordersCount,
            lifetimeValue: stats.lifetimeValue,
            aov: stats.averageOrderValue,
            lastOrderAt: stats.lastOrderAt ? isoDay(stats.lastOrderAt) : '',
            createdAt: isoDay(customer.createdAt),
          }
        })
        .sort((a, b) => b.lifetimeValue - a.lifetimeValue)

      const buckets = new Map(seriesBuckets(from, to, groupBy).map((key) => [key, { date: key, value: 0 }]))
      let newInRange = 0
      for (const customer of store.customers) {
        if (!withinRange(customer.createdAt, from, to)) continue
        newInRange += 1
        const entry = buckets.get(bucketKey(customer.createdAt, groupBy))
        if (entry) entry.value += 1
      }
      const totals = rows.reduce(
        (acc, row) => ({
          customers: acc.customers + 1,
          orders: acc.orders + row.orders,
          lifetimeValue: acc.lifetimeValue + row.lifetimeValue,
        }),
        { customers: 0, orders: 0, lifetimeValue: 0 },
      )
      totals.newInRange = newInRange
      return { rows, totals, series: [...buckets.values()] }
    },
  },

  discounts: {
    label: 'Discounts',
    description: 'Redemptions and the revenue each code influenced.',
    groupBy: false,
    columns: [
      text('code', 'Code'), text('type', 'Type'), number('redemptions', 'Redemptions'),
      money('discountTotal', 'Discount given'), money('revenue', 'Revenue influenced'),
      number('usageLimit', 'Usage limit'), text('isActive', 'Active'),
    ],
    build(store, { from, to }) {
      const usage = new Map()
      for (const order of revenueOrdersIn(store, from, to)) {
        const code = order.discount?.code
        if (!code) continue
        const entry = usage.get(code) || { redemptions: 0, discountTotal: 0, revenue: 0 }
        entry.redemptions += 1
        entry.discountTotal += order.discountTotal
        entry.revenue += order.total
        usage.set(code, entry)
      }
      const rows = store.discounts
        .map((discount) => {
          const stats = usage.get(discount.code)
          return {
            code: discount.code,
            type: discount.type,
            redemptions: stats?.redemptions ?? 0,
            discountTotal: stats?.discountTotal ?? 0,
            revenue: stats?.revenue ?? 0,
            usageLimit: discount.usageLimit ?? 0,
            isActive: discount.isActive ? 'yes' : 'no',
          }
        })
        .sort((a, b) => b.redemptions - a.redemptions)
      const totals = rows.reduce(
        (acc, row) => ({
          redemptions: acc.redemptions + row.redemptions,
          discountTotal: acc.discountTotal + row.discountTotal,
          revenue: acc.revenue + row.revenue,
        }),
        { redemptions: 0, discountTotal: 0, revenue: 0 },
      )
      return { rows, totals, series: rows.map((row) => ({ label: row.code, value: row.discountTotal })) }
    },
  },

  taxes: {
    label: 'Tax',
    description: 'GST collected per period, with the taxable base.',
    groupBy: true,
    columns: [
      dateCol('date', 'Date'), number('orders', 'Orders'), money('taxableBase', 'Taxable base'),
      percent('rate', 'Rate %'), money('tax', 'Tax collected'), money('total', 'Gross total'),
    ],
    build(store, { from, to, groupBy }) {
      const buckets = new Map(
        seriesBuckets(from, to, groupBy).map((key) => [
          key,
          { date: key, orders: 0, taxableBase: 0, tax: 0, total: 0, rate: store.settings.taxRatePercent },
        ]),
      )
      for (const order of revenueOrdersIn(store, from, to)) {
        const entry = buckets.get(bucketKey(order.placedAt, groupBy))
        if (!entry) continue
        entry.orders += 1
        entry.taxableBase += order.subtotal - order.discountTotal
        entry.tax += order.taxTotal
        entry.total += order.total
        entry.rate = order.taxRatePercent
      }
      const rows = [...buckets.values()]
      const totals = rows.reduce(
        (acc, row) => ({
          orders: acc.orders + row.orders,
          taxableBase: acc.taxableBase + row.taxableBase,
          tax: acc.tax + row.tax,
          total: acc.total + row.total,
        }),
        { orders: 0, taxableBase: 0, tax: 0, total: 0 },
      )
      return { rows, totals, series: rows.map((row) => ({ date: row.date, value: row.tax })) }
    },
  },

  'abandoned-carts': {
    label: 'Abandoned bags',
    description: 'Active bags with items that have not been checked out.',
    groupBy: false,
    columns: [
      text('customer', 'Customer'), text('email', 'Email'), number('items', 'Items'),
      money('value', 'Bag value'), dateCol('updatedAt', 'Last activity'), number('ageHours', 'Age (hours)'),
    ],
    build(store, { from, to }) {
      const rows = store.carts
        .filter((cart) => cart.items.length && withinRange(cart.updatedAt, from, to))
        .map((cart) => ({
          cartId: cart.id,
          customer: cart.customer,
          email: cart.email,
          items: cart.items.reduce((sum, item) => sum + item.quantity, 0),
          value: cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0),
          updatedAt: isoDay(cart.updatedAt),
          ageHours: Math.round((Date.now() - new Date(cart.updatedAt).getTime()) / 3600000),
        }))
        .sort((a, b) => b.value - a.value)
      const totals = rows.reduce(
        (acc, row) => ({ carts: acc.carts + 1, value: acc.value + row.value }),
        { carts: 0, value: 0 },
      )
      return { rows, totals, series: [] }
    },
  },

  'low-stock': {
    label: 'Low stock',
    description: 'Every variant at or below its low-stock threshold.',
    groupBy: false,
    columns: [
      text('productTitle', 'Product'), text('sku', 'SKU'), text('variantTitle', 'Variant'),
      number('inventoryQuantity', 'On hand'), number('lowStockThreshold', 'Threshold'),
      number('incoming', 'Incoming'), text('status', 'Status'),
    ],
    build(store) {
      const rows = inventoryRows(store)
        .filter((row) => row.status !== 'in_stock')
        .sort((a, b) => a.inventoryQuantity - b.inventoryQuantity)
      return {
        rows,
        totals: {
          variants: rows.length,
          outOfStock: rows.filter((row) => row.status === 'out_of_stock').length,
        },
        series: [],
      }
    },
  },

  approvals: {
    label: 'Registrations & approvals',
    description: 'Account applications, their outcome and how long review took.',
    groupBy: true,
    columns: [
      text('name', 'Applicant'), text('email', 'Email'), text('company', 'Company'),
      text('status', 'Status'), dateCol('createdAt', 'Applied'), dateCol('approvedAt', 'Reviewed'),
      number('hoursToDecision', 'Hours to decision'),
    ],
    build(store, { from, to, groupBy }) {
      const applicants = store.customers.filter((customer) => withinRange(customer.createdAt, from, to))
      const rows = applicants
        .map((customer) => ({
          userId: customer.id,
          name: `${customer.firstName} ${customer.lastName}`,
          email: customer.email,
          company: customer.company || '',
          status: customer.status,
          createdAt: isoDay(customer.createdAt),
          approvedAt: customer.approvedAt ? isoDay(customer.approvedAt) : '',
          hoursToDecision: customer.approvedAt
            ? Math.round((new Date(customer.approvedAt) - new Date(customer.createdAt)) / 3600000)
            : 0,
        }))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

      const totals = rows.reduce(
        (acc, row) => {
          acc.total += 1
          acc[row.status] = (acc[row.status] || 0) + 1
          return acc
        },
        { total: 0, pending: 0, approved: 0, rejected: 0, suspended: 0 },
      )

      const buckets = new Map(seriesBuckets(from, to, groupBy).map((key) => [key, { date: key, value: 0 }]))
      for (const customer of applicants) {
        const entry = buckets.get(bucketKey(customer.createdAt, groupBy))
        if (entry) entry.value += 1
      }
      return { rows, totals, series: [...buckets.values()] }
    },
  },
}

function runReport(store, key, query) {
  const definition = REPORT_DEFINITIONS[key]
  if (!definition) throw notFound(`No report named "${key}"`)
  const range = parseRange(query)
  const { rows, totals, series } = definition.build(store, range)
  return {
    report: key,
    label: definition.label,
    description: definition.description,
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    groupBy: definition.groupBy ? range.groupBy : null,
    columns: definition.columns,
    rows,
    totals,
    series: series || [],
  }
}

const reportRoutes = [
  {
    method: 'get',
    pattern: '/admin/reports',
    handler: () =>
      ok(
        Object.entries(REPORT_DEFINITIONS).map(([key, definition]) => ({
          key,
          label: definition.label,
          description: definition.description,
          groupBy: Boolean(definition.groupBy),
          columns: definition.columns,
        })),
      ),
  },
  {
    method: 'get',
    pattern: '/admin/reports/:report',
    handler: ({ store, params, query }) => {
      const result = runReport(store, params.report, query)
      if (query.format === 'csv') {
        const csv = toCSV(
          result.columns.map((column) => ({ key: column.key, label: column.label })),
          result.rows,
        )
        return { blob: csvBlob(csv), filename: `dayedes-${params.report}.csv` }
      }
      return ok(result)
    },
  },
]

/* ========================================================================== */
/* Activity                                                                   */
/* ========================================================================== */

const activityRoutes = [
  {
    method: 'get',
    pattern: '/admin/activity',
    handler: ({ store, query }) => {
      let rows = store.activity.slice()
      if (query.action) rows = rows.filter((entry) => matchesQuery([entry.action], query.action))
      if (query.entity) rows = rows.filter((entry) => matchesQuery([entry.entity], query.entity))
      if (query.actorId) rows = rows.filter((entry) => entry.actor?.id === query.actorId)
      rows.sort((a, b) => new Date(b.at) - new Date(a.at))
      const page = paginate(rows, query, 50)
      return ok(page.rows, page.meta)
    },
  },
]

/* ========================================================================== */
/* Content / CMS                                                              */
/* ========================================================================== */

const contentRoutes = [
  { method: 'get', pattern: '/content/pages', handler: ({ store }) => ok(store.pages) },
  {
    method: 'get',
    pattern: '/content/pages/:key',
    handler: ({ store, params }) => {
      const page = store.pages.find((entry) => entry.key === params.key)
      if (!page) throw notFound(`No content page with key ${params.key}`)
      return ok(page)
    },
  },
  {
    method: 'put',
    pattern: '/content/pages/:key',
    handler: ({ store, params, body }) => {
      let page = store.pages.find((entry) => entry.key === params.key)
      if (!page) {
        page = { key: params.key, title: params.key, published: false, body: '', seo: {}, sections: [] }
        store.pages.push(page)
      }
      Object.assign(page, {
        title: body?.title ?? page.title,
        published: body?.published ?? page.published,
        body: body?.body ?? page.body,
        seo: body?.seo ?? page.seo,
        sections: (body?.sections ?? page.sections).map((section, index) => ({
          ...section,
          id: section.id || nextId('sec'),
          position: index,
        })),
      })
      touch(page)
      recordActivity(store, 'content.page_saved', 'page', page.key, { sections: page.sections.length })
      return ok(page)
    },
  },
  {
    method: 'get',
    pattern: '/content/faqs',
    handler: ({ store }) => ok([...store.faqs].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))),
  },
  {
    method: 'post',
    pattern: '/content/faqs',
    handler: ({ store, body }) => {
      if (!body?.question || !body?.answer) {
        throw badRequest('A question and an answer are required', [
          { field: 'question', message: 'Required' },
          { field: 'answer', message: 'Required' },
        ])
      }
      const faq = {
        id: nextId('faq'),
        category: body.category || '',
        question: body.question,
        answer: body.answer,
        position: body.position ?? store.faqs.length,
        createdAt: iso(Date.now()),
        updatedAt: iso(Date.now()),
      }
      store.faqs.push(faq)
      recordActivity(store, 'content.faq_created', 'faq', faq.id, { question: faq.question })
      return created(faq)
    },
  },
  {
    method: 'patch',
    pattern: '/content/faqs/:id',
    handler: ({ store, params, body }) => {
      const faq = store.faqs.find((entry) => entry.id === params.id)
      if (!faq) throw notFound(`No FAQ with id ${params.id}`)
      Object.assign(faq, body || {})
      touch(faq)
      return ok(faq)
    },
  },
  {
    method: 'delete',
    pattern: '/content/faqs/:id',
    handler: ({ store, params }) => {
      const before = store.faqs.length
      store.faqs = store.faqs.filter((entry) => entry.id !== params.id)
      if (store.faqs.length === before) throw notFound(`No FAQ with id ${params.id}`)
      recordActivity(store, 'content.faq_deleted', 'faq', params.id, null)
      return ok({ deleted: true, id: params.id })
    },
  },
  {
    method: 'get',
    pattern: '/content/contact-messages',
    handler: ({ store, query }) => {
      let rows = store.messages.slice()
      if (query.status) rows = rows.filter((message) => message.status === query.status)
      if (query.q) {
        rows = rows.filter((message) =>
          matchesQuery([message.name, message.email, message.subject, message.message], query.q),
        )
      }
      rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      const page = paginate(rows, query, 20)
      return ok(page.rows, page.meta)
    },
  },
  {
    method: 'patch',
    pattern: '/content/contact-messages/:id',
    handler: ({ store, params, body }) => {
      const message = store.messages.find((entry) => entry.id === params.id)
      if (!message) throw notFound(`No message with id ${params.id}`)
      if (body?.status) message.status = body.status
      if (body?.internalNote !== undefined) message.internalNote = body.internalNote
      touch(message)
      return ok(message)
    },
  },
  {
    method: 'post',
    pattern: '/content/contact',
    handler: ({ store, body }) => {
      const message = {
        id: nextId('msg'),
        name: body?.name || 'Anonymous',
        email: body?.email || '',
        subject: body?.subject || '',
        message: body?.message || '',
        orderNumber: body?.orderNumber || '',
        status: 'new',
        internalNote: '',
        createdAt: iso(Date.now()),
      }
      store.messages.unshift(message)
      return created(message)
    },
  },
  { method: 'get', pattern: '/content/settings', handler: ({ store }) => ok(store.settings) },
  {
    method: 'put',
    pattern: '/content/settings',
    handler: ({ store, body }) => {
      store.settings = { ...store.settings, ...(body || {}) }
      recordActivity(store, 'settings.updated', 'settings', 'store', Object.keys(body || {}))
      return ok(store.settings)
    },
  },
]

/* ========================================================================== */
/* Health                                                                     */
/* ========================================================================== */

const healthRoutes = [
  {
    method: 'get',
    pattern: '/health',
    handler: () =>
      ok({
        status: 'ok',
        db: 'demo-fixtures',
        s3: 'disabled',
        razorpay: 'disabled',
        uptime: Math.round(performance.now() / 1000),
        version: 'demo',
      }),
  },
]

/* ========================================================================== */
/* Table + matcher                                                            */
/* ========================================================================== */

export const ROUTES = [
  ...authRoutes,
  ...dashboardRoutes,
  ...productRoutes,
  ...inventoryRoutes,
  ...importRoutes,
  ...exportRoutes,
  ...uploadRoutes,
  ...orderRoutes,
  ...customerRoutes,
  ...discountRoutes,
  ...userRoutes,
  ...reportRoutes,
  ...activityRoutes,
  ...contentRoutes,
  ...healthRoutes,
].map((route) => ({ ...route, segments: route.pattern.split('/').filter(Boolean) }))

/** Matches `method + path` against the table; first match wins. */
export function matchRoute(method, path) {
  const parts = path.split('/').filter(Boolean)
  for (const route of ROUTES) {
    if (route.method !== method) continue
    const params = {}
    let matched = true
    for (let index = 0; index < route.segments.length; index += 1) {
      const segment = route.segments[index]
      if (segment === '*') {
        params.wildcard = parts.slice(index).join('/')
        return { route, params }
      }
      const value = parts[index]
      if (value === undefined) {
        matched = false
        break
      }
      if (segment.startsWith(':')) params[segment.slice(1)] = decodeURIComponent(value)
      else if (segment !== value) {
        matched = false
        break
      }
    }
    if (matched && parts.length === route.segments.length) return { route, params }
  }
  return null
}

export { REPORT_DEFINITIONS, runReport }
