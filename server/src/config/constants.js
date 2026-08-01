export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  STAFF: 'staff',
  ADMIN: 'admin',
  SUPERADMIN: 'superadmin',
});
export const ROLE_VALUES = Object.values(ROLES);
export const STAFF_ROLES = [ROLES.STAFF, ROLES.ADMIN, ROLES.SUPERADMIN];
export const ELEVATED_ROLES = [ROLES.ADMIN, ROLES.SUPERADMIN];

export const USER_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  SUSPENDED: 'suspended',
});
export const USER_STATUS_VALUES = Object.values(USER_STATUS);

export const PERMISSIONS = Object.freeze([
  { key: 'products.read', label: 'View products' },
  { key: 'products.write', label: 'Create & edit products' },
  { key: 'inventory.write', label: 'Adjust inventory' },
  { key: 'orders.read', label: 'View orders' },
  { key: 'orders.write', label: 'Update & refund orders' },
  { key: 'customers.read', label: 'View customers' },
  { key: 'customers.approve', label: 'Approve & reject customers' },
  { key: 'content.write', label: 'Edit content, FAQs & messages' },
  { key: 'discounts.write', label: 'Manage discounts' },
  { key: 'reports.read', label: 'View reports' },
  { key: 'settings.write', label: 'Edit store settings' },
  { key: 'users.write', label: 'Manage staff accounts' },
  { key: 'media.write', label: 'Upload & delete media' },
  { key: 'import.write', label: 'Run bulk imports' },
]);
export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);

export const PRODUCT_STATUS = ['draft', 'published', 'archived'];

export const ORDER_STATUS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];
export const PAYMENT_STATUS = ['unpaid', 'authorized', 'paid', 'refunded', 'partially_refunded', 'failed'];
export const FULFILLMENT_STATUS = ['unfulfilled', 'partially_fulfilled', 'fulfilled', 'returned'];
export const PAYMENT_METHODS = ['cod', 'razorpay'];

export const CANCELLABLE_STATUSES = ['pending', 'confirmed'];
export const REVENUE_STATUSES = ['confirmed', 'processing', 'shipped', 'delivered'];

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
];

export const SECTION_TYPES = [
  'hero',
  'banner',
  'featured-products',
  'editorial',
  'split',
  'quote',
  'logos',
  'newsletter',
  'richtext',
  'faq-list',
  'contact-form',
];

export const CONTACT_STATUS = ['new', 'read', 'resolved'];

export const DISCOUNT_TYPES = ['percentage', 'fixed', 'free_shipping'];

export const CURRENCY = 'INR';
export const REFRESH_COOKIE = 'dyd_rt';

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export const SIZES = ['XS', 'S', 'M', 'L', 'XL'];
export const BRAND_COLOURS = ['Indigo', 'Sage', 'Ivory', 'Warm Grey', 'Charcoal', 'Ink'];

export const UPLOAD_LIMITS = Object.freeze({
  maxFileSize: 10 * 1024 * 1024,
  maxFiles: 20,
  mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
});

export const IMPORT_TYPES = ['products', 'inventory'];
export const EXPORT_TYPES = ['products', 'inventory', 'orders', 'customers'];

export const SHIPPING_OPTIONS = [
  {
    id: 'standard',
    name: 'Standard delivery',
    description: 'Complimentary on orders above the free-shipping threshold.',
    amount: 15000,
    estimatedDays: '4–6 working days',
  },
  {
    id: 'express',
    name: 'Express delivery',
    description: 'Priority dispatch, metro cities.',
    amount: 45000,
    estimatedDays: '1–2 working days',
  },
  {
    id: 'white-glove',
    name: 'White-glove appointment',
    description: 'Hand delivered with fitting appointment. Selected cities.',
    amount: 120000,
    estimatedDays: 'Scheduled with our client team',
  },
];

export const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  PENDING_APPROVAL: 403,
  REJECTED: 403,
  SUSPENDED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  SERVER_ERROR: 500,
});
