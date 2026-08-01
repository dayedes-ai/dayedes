export const TOKEN_STORAGE_KEY = 'dyd_at';
export const RECENT_SEARCHES_KEY = 'dyd_recent_searches';
export const MAX_RECENT_SEARCHES = 6;

export const USER_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  SUSPENDED: 'suspended',
};

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name_asc', label: 'Alphabetical' },
  { value: 'popular', label: 'Most popular' },
];

export const PAGE_SIZE = 24;

export const ORDER_STATUS_FLOW = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export const ORDER_STATUS_LABELS = {
  pending: 'Order placed',
  confirmed: 'Confirmed',
  processing: 'In the atelier',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export const ORDER_STATUS_TONE = {
  pending: 'warning',
  confirmed: 'accent',
  processing: 'accent',
  shipped: 'accent',
  delivered: 'success',
  cancelled: 'danger',
  refunded: 'neutral',
};

export const PAYMENT_STATUS_LABELS = {
  unpaid: 'Payable on delivery',
  authorized: 'Authorised',
  paid: 'Paid',
  refunded: 'Refunded',
  partially_refunded: 'Partially refunded',
  failed: 'Payment failed',
};

export const FULFILLMENT_STATUS_LABELS = {
  unfulfilled: 'Not yet dispatched',
  partially_fulfilled: 'Partially dispatched',
  fulfilled: 'Dispatched',
  returned: 'Returned',
};

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

export const PUBLIC_ROUTES = [
  '/login',
  '/register',
  '/register/pending',
  '/forgot-password',
  '/reset-password',
  '/privacy-policy',
  '/terms-conditions',
];

/** Navigation used until store settings / categories load. */
export const FALLBACK_NAV = [
  {
    label: 'Shop',
    href: '/shop',
    columns: [
      {
        heading: 'Categories',
        links: [
          { label: 'Dresses', href: '/shop/dresses' },
          { label: 'Shirts & Blouses', href: '/shop/shirts-blouses' },
          { label: 'Trousers', href: '/shop/trousers' },
          { label: 'Knitwear', href: '/shop/knitwear' },
          { label: 'Outerwear', href: '/shop/outerwear' },
        ],
      },
      {
        heading: 'Collections',
        links: [
          { label: 'Resort SS26', href: '/collections/resort-ss26' },
          { label: 'The Linen Edit', href: '/collections/the-linen-edit' },
          { label: 'Occasion', href: '/collections/occasion' },
          { label: 'Everyday Essentials', href: '/collections/everyday-essentials' },
        ],
      },
      {
        heading: 'Discover',
        links: [
          { label: 'New Arrivals', href: '/shop?sort=newest' },
          { label: 'Best Sellers', href: '/shop?sort=popular' },
          { label: 'Size Guide', href: '/shipping-info' },
          { label: 'Our Story', href: '/about' },
        ],
      },
    ],
  },
  { label: 'Collections', href: '/collections/resort-ss26' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export const SIZE_GUIDE = {
  'womens-apparel': {
    title: "Women's apparel",
    intro:
      'Dayedes garments are cut on an Indian size block and finished by hand, so allow a 1–2 cm tolerance. Measurements below are of the body, not the garment.',
    columns: ['Size', 'UK', 'Bust (in)', 'Waist (in)', 'Hip (in)'],
    rows: [
      ['XS', '6', '31½', '24', '34'],
      ['S', '8', '33', '25½', '35½'],
      ['M', '10', '34½', '27', '37'],
      ['L', '12', '36½', '29', '39'],
      ['XL', '14', '38½', '31', '41'],
      ['XXL', '16', '41', '33½', '43½'],
    ],
    notes: [
      'Measure over light clothing, keeping the tape level and comfortably loose.',
      'Between two sizes? Take the larger for tailored pieces, the smaller for knits.',
      'Our fit notes on each product page tell you whether a style runs relaxed or close.',
    ],
  },
};

/** Named colours used across the collection → swatch fills. */
export const COLOR_SWATCHES = {
  indigo: '#1F2A44',
  ink: '#141518',
  black: '#141518',
  charcoal: '#555857',
  slate: '#6B7280',
  sage: '#A3B18A',
  olive: '#6E7B54',
  moss: '#5A6A48',
  bone: '#EFE9DF',
  ivory: '#F6F2EA',
  cream: '#F3EDE2',
  white: '#FFFFFF',
  sand: '#D9CBB6',
  camel: '#C1A278',
  clay: '#B98C74',
  terracotta: '#B06A4F',
  rust: '#9C5A3C',
  blush: '#E7CFC7',
  rose: '#D3A0A0',
  wine: '#6B2B36',
  burgundy: '#5C2130',
  navy: '#22314F',
  denim: '#41608B',
  sky: '#A9C0D6',
  emerald: '#2F5D50',
  forest: '#2C4739',
  mustard: '#C89A3C',
  ochre: '#B8842B',
  grey: '#9A9894',
  gray: '#9A9894',
  stone: '#C9C3BA',
  taupe: '#B4A99B',
  chocolate: '#4E3629',
  lilac: '#C3B8D8',
};

export function colorToHex(name) {
  if (!name) return 'var(--color-border)';
  const key = String(name).toLowerCase().trim();
  if (COLOR_SWATCHES[key]) return COLOR_SWATCHES[key];
  const partial = Object.keys(COLOR_SWATCHES).find((swatch) => key.includes(swatch));
  return partial ? COLOR_SWATCHES[partial] : '#C9C3BA';
}
