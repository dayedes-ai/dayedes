export const NAV_GROUPS = ['Catalog', 'Sales', 'Customers', 'Content', 'Insights', 'System']

export const STAFF_ROLES = ['staff', 'admin', 'superadmin']

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
]

/** Forward-only progression used by the "advance status" action. */
export const ORDER_STATUS_FLOW = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
}

export const PAYMENT_STATUSES = [
  'unpaid',
  'authorized',
  'paid',
  'refunded',
  'partially_refunded',
  'failed',
]

export const FULFILLMENT_STATUSES = [
  'unfulfilled',
  'partially_fulfilled',
  'fulfilled',
  'returned',
]

export const PRODUCT_STATUSES = ['draft', 'published', 'archived']

export const CUSTOMER_STATUSES = ['pending', 'approved', 'rejected', 'suspended']

export const CARRIERS = ['Delhivery', 'Bluedart', 'DTDC', 'Ecom Express', 'India Post', 'Shiprocket', 'Other']

export const CONTENT_PAGE_KEYS = [
  'home',
  'about',
  'faq',
  'contact',
  'shipping-info',
  'privacy-policy',
  'terms-conditions',
  'returns',
  'size-guide',
]

export const DATE_PRESETS = [
  { id: '7d', label: 'Last 7 days', days: 7 },
  { id: '30d', label: 'Last 30 days', days: 30 },
  { id: '90d', label: 'Last 90 days', days: 90 },
  { id: '12m', label: 'Last 12 months', days: 365 },
]

export const PAGE_SIZES = [20, 50, 100]
