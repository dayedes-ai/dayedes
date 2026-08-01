/**
 * The in-memory demo store.
 *
 * Everything the route table needs — filtering, faceting, the pricing engine,
 * checkout and the order log — lives here. Mutations really mutate, so a piece
 * added to the bag is there on the next read, and stock decremented at checkout
 * stays decremented. State is memory-only and resets on reload; the banner says
 * so.
 *
 * The pricing engine is a straight port of `server/src/services/cart.service.js`
 * so totals in the demo match totals against the real API to the paisa.
 */

import { PAYMENT_METHODS, PERSONAS, SHIPPING_OPTIONS, oid, seedState } from './data';

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

const STATUS_BY_CODE = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  PENDING_APPROVAL: 403,
  REJECTED: 403,
  SUSPENDED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  SERVER_ERROR: 500,
};

export class DemoError extends Error {
  constructor(code, message, details = []) {
    super(message);
    this.name = 'DemoError';
    this.code = code;
    this.status = STATUS_BY_CODE[code] ?? 500;
    this.details = details;
  }
}

export const fail = (code, message, details) => {
  throw new DemoError(code, message, details);
};

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

export const state = seedState();

const clone = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

export const currentUser = () => state.users[state.personaKey];

export const personaList = () =>
  PERSONAS.map(({ key, label, hint, route }) => ({ key, label, hint, route }));

const PERSONA_STORAGE_KEY = 'dyd_demo_persona';

export function setPersona(key) {
  if (!state.users[key]) fail('VALIDATION_ERROR', `Unknown persona "${key}".`);
  state.personaKey = key;
  try {
    window.sessionStorage.setItem(PERSONA_STORAGE_KEY, key);
  } catch {
    /* storage unavailable — the in-memory persona still switches */
  }
  return currentUser();
}

/**
 * Keeps the chosen persona across a reload within the same tab, so signing out
 * and back in — or a hard navigation — does not silently drop the reviewer back
 * to the approved customer. Fixture data still resets; this is a view setting.
 */
export function restorePersona() {
  let stored = null;
  try {
    stored = window.sessionStorage.getItem(PERSONA_STORAGE_KEY);
  } catch {
    stored = null;
  }
  state.personaKey = stored && state.users[stored] ? stored : 'approved';
  return state.personaKey;
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export const percentOf = (amount, percent) => Math.round((amount * percent) / 100);

const toArray = (value) => {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value.flatMap((entry) => toArray(entry));
  return String(value)
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
};

const toInt = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const includesCI = (haystack, needle) =>
  String(haystack ?? '').toLowerCase().includes(needle);

function paginate(rows, params, defaultLimit = 20) {
  const page = Math.max(1, toInt(params.page) ?? 1);
  const limit = Math.min(100, Math.max(1, toInt(params.limit) ?? defaultLimit));
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  return { items: rows.slice(start, start + limit), meta: { page, limit, total, pages } };
}

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

const variantIsInStock = (variant) => variant.allowBackorder || variant.inventoryQuantity > 0;

/** Contract-shaped product. Derived fields are recomputed from live variants. */
export function serializeProduct(product, { includeVariants = true } = {}) {
  const prices = product.variants.map((variant) => variant.price);
  const out = {
    ...clone(product),
    priceRange: { min: Math.min(...prices), max: Math.max(...prices) },
    totalInventory: product.variants.reduce((sum, variant) => sum + variant.inventoryQuantity, 0),
  };
  if (includeVariants) {
    out.variants = product.variants.map((variant) => ({
      ...clone(variant),
      inStock: variantIsInStock(variant),
      isLowStock: variant.inventoryQuantity <= variant.lowStockThreshold,
    }));
  } else {
    delete out.variants;
  }
  return out;
}

export const findProduct = (idOrSlug) =>
  state.products.find(
    (product) => product.slug === idOrSlug || product.handle === idOrSlug || product.id === idOrSlug,
  ) ?? null;

export function findVariant(variantId) {
  for (const product of state.products) {
    const variant = product.variants.find((row) => row.id === variantId);
    if (variant) return { product, variant };
  }
  return null;
}

const categoryBySlugOrId = (value) =>
  state.categories.find((row) => row.slug === value || row.id === value) ?? null;

const collectionBySlugOrId = (value) =>
  state.collections.find((row) => row.slug === value || row.id === value) ?? null;

/** Every filter the contract lists, applied for real against the store. */
export function filterProducts(params = {}) {
  let rows = state.products.filter((product) => product.status === 'published');

  const q = String(params.q ?? '').trim().toLowerCase();
  if (q) {
    rows = rows.filter(
      (product) =>
        includesCI(product.title, q) ||
        includesCI(product.subtitle, q) ||
        includesCI(product.description, q) ||
        product.tags.some((tag) => includesCI(tag, q)) ||
        product.variants.some((variant) => includesCI(variant.sku, q)),
    );
  }

  if (params.category) {
    const category = categoryBySlugOrId(params.category);
    if (!category) return [];
    // A parent category also shows everything filed under its children.
    const ids = [
      category.id,
      ...state.categories.filter((row) => row.parentId === category.id).map((row) => row.id),
    ];
    rows = rows.filter((product) => ids.includes(product.categoryId));
  }

  if (params.collection) {
    const collection = collectionBySlugOrId(params.collection);
    if (!collection) return [];
    rows = rows.filter((product) => product.collections.some((row) => row.id === collection.id));
  }

  const sizes = toArray(params.size);
  if (sizes.length) {
    rows = rows.filter((product) =>
      product.variants.some((variant) => sizes.includes(variant.options.Size)),
    );
  }

  const colors = toArray(params.color);
  if (colors.length) {
    rows = rows.filter((product) =>
      product.variants.some((variant) => colors.includes(variant.options.Colour)),
    );
  }

  const tags = toArray(params.tags);
  if (tags.length) {
    rows = rows.filter((product) => product.tags.some((tag) => tags.includes(tag)));
  }

  const minPrice = toInt(params.minPrice);
  const maxPrice = toInt(params.maxPrice);
  if (minPrice !== undefined || maxPrice !== undefined) {
    rows = rows.filter((product) => {
      const low = Math.min(...product.variants.map((variant) => variant.price));
      if (minPrice !== undefined && low < minPrice) return false;
      if (maxPrice !== undefined && low > maxPrice) return false;
      return true;
    });
  }

  if (params.isFeatured !== undefined) {
    const want = params.isFeatured === true || params.isFeatured === 'true';
    rows = rows.filter((product) => product.isFeatured === want);
  }
  if (params.isNewArrival !== undefined) {
    const want = params.isNewArrival === true || params.isNewArrival === 'true';
    rows = rows.filter((product) => product.isNewArrival === want);
  }

  return rows;
}

const SORTERS = {
  newest: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  price_asc: (a, b) => lowestPrice(a) - lowestPrice(b),
  price_desc: (a, b) => lowestPrice(b) - lowestPrice(a),
  name_asc: (a, b) => a.title.localeCompare(b.title),
  popular: (a, b) => b.salesCount - a.salesCount || Date.parse(b.createdAt) - Date.parse(a.createdAt),
};

const lowestPrice = (product) => Math.min(...product.variants.map((variant) => variant.price));

export function sortProducts(rows, params = {}) {
  const sorter = SORTERS[params.sort] ?? (params.q ? SORTERS.popular : SORTERS.newest);
  return [...rows].sort(sorter);
}

/**
 * Facets over the *filtered* set — the same scope the server uses, so narrowing
 * by size really does shrink the colour counts next to it.
 */
export function buildFacets(rows) {
  const categoryCounts = new Map();
  const sizeCounts = new Map();
  const colorCounts = new Map();
  const tagCounts = new Map();
  let min = Infinity;
  let max = -Infinity;

  for (const product of rows) {
    if (product.category) {
      const key = product.category.slug;
      const entry = categoryCounts.get(key) ?? { value: key, label: product.category.name, count: 0 };
      entry.count += 1;
      categoryCounts.set(key, entry);
    }

    const sizes = new Set(product.variants.map((variant) => variant.options.Size));
    for (const size of sizes) {
      sizeCounts.set(size, (sizeCounts.get(size) ?? 0) + 1);
    }
    const colours = new Set(product.variants.map((variant) => variant.options.Colour));
    for (const colour of colours) {
      colorCounts.set(colour, (colorCounts.get(colour) ?? 0) + 1);
    }
    for (const tag of product.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }

    for (const variant of product.variants) {
      if (variant.price < min) min = variant.price;
      if (variant.price > max) max = variant.price;
    }
  }

  const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const asFacets = (map, sorter) =>
    [...map.entries()]
      .map(([value, count]) => ({ value, label: value, count }))
      .sort(sorter ?? ((a, b) => a.label.localeCompare(b.label)));

  return {
    categories: [...categoryCounts.values()].sort((a, b) => b.count - a.count),
    sizes: asFacets(sizeCounts, (a, b) => SIZE_ORDER.indexOf(a.value) - SIZE_ORDER.indexOf(b.value)),
    colors: asFacets(colorCounts),
    tags: asFacets(tagCounts, (a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    priceRange: {
      min: Number.isFinite(min) ? min : 0,
      max: Number.isFinite(max) ? max : 0,
    },
    optionNames: ['Size', 'Colour'],
  };
}

export function listProducts(params = {}) {
  const filtered = filterProducts(params);
  const sorted = sortProducts(filtered, params);
  const { items, meta } = paginate(sorted, params, 20);
  meta.facets = buildFacets(filtered);
  return { items: items.map((product) => serializeProduct(product)), meta };
}

/** Four related pieces: same category first, then shared collections, then new. */
export function relatedProducts(product, limit = 4) {
  const pool = state.products.filter(
    (row) => row.id !== product.id && row.status === 'published',
  );
  const picked = [];
  const take = (candidates) => {
    for (const candidate of candidates) {
      if (picked.length >= limit) break;
      if (!picked.some((row) => row.id === candidate.id)) picked.push(candidate);
    }
  };

  take(pool.filter((row) => row.categoryId === product.categoryId));
  take(
    pool.filter((row) =>
      row.collections.some((collection) =>
        product.collections.some((own) => own.id === collection.id),
      ),
    ),
  );
  take([...pool].sort(SORTERS.newest));

  return picked.slice(0, limit).map((row) => serializeProduct(row));
}

export function suggest(term) {
  const q = String(term ?? '').trim().toLowerCase();
  if (q.length < 2) return { products: [], categories: [], collections: [] };

  const products = state.products
    .filter(
      (product) =>
        product.status === 'published' &&
        (includesCI(product.title, q) ||
          includesCI(product.subtitle, q) ||
          product.tags.some((tag) => includesCI(tag, q))),
    )
    .sort(SORTERS.popular)
    .slice(0, 8)
    .map((product) => ({
      id: product.id,
      slug: product.slug,
      title: product.title,
      thumbnail: product.thumbnail,
      price: lowestPrice(product),
    }));

  const categories = state.categories
    .filter((row) => row.isActive && includesCI(row.name, q))
    .slice(0, 8)
    .map((row) => ({ id: row.id, name: row.name, slug: row.slug }));

  const collections = state.collections
    .filter((row) => row.isActive && includesCI(row.name, q))
    .slice(0, 8)
    .map((row) => ({ id: row.id, name: row.name, slug: row.slug }));

  return { products, categories, collections };
}

export function categoryTree() {
  const countFor = (categoryId) =>
    state.products.filter(
      (product) => product.status === 'published' && product.categoryId === categoryId,
    ).length;

  const build = (parentId) =>
    state.categories
      .filter((row) => row.isActive && row.parentId === parentId)
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
      .map((row) => {
        const children = build(row.id);
        const total = countFor(row.id) + children.reduce((sum, child) => sum + child.productCount, 0);
        return { ...clone(row), productCount: total, children };
      });

  return build(null);
}

export function collectionList() {
  return state.collections
    .filter((row) => row.isActive)
    .sort((a, b) => a.position - b.position)
    .map((row) => ({
      ...clone(row),
      productCount: state.products.filter(
        (product) =>
          product.status === 'published' &&
          product.collections.some((entry) => entry.id === row.id),
      ).length,
    }));
}

/* ------------------------------------------------------------------ */
/* Cart — the pricing engine                                           */
/* ------------------------------------------------------------------ */

export function shippingOptionsFor(subtotalAfterDiscount) {
  const threshold = state.settings.freeShippingThreshold ?? 0;
  return SHIPPING_OPTIONS.map((option) => {
    const free = option.id === 'standard' && threshold > 0 && subtotalAfterDiscount >= threshold;
    return { ...option, amount: free ? 0 : option.amount, isFree: free };
  });
}

function evaluateDiscount(record, { subtotal }) {
  if (!record) return { valid: false, reason: 'That code is not recognised.' };
  if (!record.isActive) return { valid: false, reason: 'That code is no longer active.' };
  if (record.startsAt && Date.parse(record.startsAt) > Date.now()) {
    return { valid: false, reason: 'That code is not active yet.' };
  }
  if (record.endsAt && Date.parse(record.endsAt) < Date.now()) {
    return { valid: false, reason: 'That code has expired.' };
  }
  if (record.usageLimit != null && record.usageCount >= record.usageLimit) {
    return { valid: false, reason: 'That code has reached its usage limit.' };
  }
  if (record.minSubtotal && subtotal < record.minSubtotal) {
    return { valid: false, reason: 'Your order does not meet the minimum for that code.' };
  }
  return { valid: true };
}

const discountByCode = (code) =>
  state.discounts.find((row) => row.code === String(code ?? '').trim().toUpperCase()) ?? null;

/** The single source of every total in the demo. */
export function computeCart(cart = state.cart) {
  const items = [];
  const unavailable = [];

  for (const line of cart.lines) {
    const found = findVariant(line.variantId);
    if (!found || found.product.status !== 'published') {
      unavailable.push({ itemId: line.id, variantId: line.variantId, reason: 'No longer available' });
      continue;
    }
    const { product, variant } = found;
    items.push({
      id: line.id,
      productId: product.id,
      variantId: variant.id,
      title: product.title,
      variantTitle: variant.title,
      sku: variant.sku,
      slug: product.slug,
      thumbnail: variant.image || product.thumbnail,
      options: { ...variant.options },
      unitPrice: variant.price,
      compareAtPrice: variant.compareAtPrice,
      quantity: line.quantity,
      lineTotal: variant.price * line.quantity,
      inventoryQuantity: variant.inventoryQuantity,
      allowBackorder: variant.allowBackorder,
      inStock: variant.allowBackorder || variant.inventoryQuantity >= line.quantity,
    });
  }

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);

  let discount = null;
  let discountTotal = 0;
  let freeShipping = false;

  if (cart.discountCode) {
    const record = discountByCode(cart.discountCode);
    const check = evaluateDiscount(record, { subtotal });
    if (check.valid) {
      if (record.type === 'percentage') discountTotal = percentOf(subtotal, record.value);
      else if (record.type === 'fixed') discountTotal = Math.min(record.value, subtotal);
      else if (record.type === 'free_shipping') freeShipping = true;
      discount = {
        id: record.id,
        code: record.code,
        type: record.type,
        value: record.value,
        amount: discountTotal,
        description: record.description,
      };
    } else {
      discount = {
        code: String(cart.discountCode).toUpperCase(),
        invalid: true,
        reason: check.reason,
        amount: 0,
      };
    }
  }

  const afterDiscount = Math.max(0, subtotal - discountTotal);
  const options = shippingOptionsFor(afterDiscount);
  const chosen = options.find((option) => option.id === cart.shippingMethodId) ?? null;
  const shippingTotal = chosen ? (freeShipping ? 0 : chosen.amount) : 0;
  const taxRatePercent = state.settings.taxRatePercent ?? 0;
  const taxTotal = percentOf(afterDiscount, taxRatePercent);

  return {
    id: cart.id,
    items,
    unavailable,
    subtotal,
    discountTotal,
    shippingTotal,
    taxTotal,
    total: afterDiscount + shippingTotal + taxTotal,
    taxRatePercent,
    currency: 'INR',
    discount,
    freeShipping,
    shippingAddress: cart.shippingAddress ? { ...cart.shippingAddress } : null,
    shippingMethod: chosen ? { id: chosen.id, name: chosen.name, amount: shippingTotal } : null,
    shippingOptions: options,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    updatedAt: new Date().toISOString(),
  };
}

export function serializeCart(totals) {
  return {
    id: totals.id,
    items: totals.items,
    subtotal: totals.subtotal,
    discountTotal: totals.discountTotal,
    shippingTotal: totals.shippingTotal,
    taxTotal: totals.taxTotal,
    total: totals.total,
    currency: totals.currency,
    discount: totals.discount,
    shippingAddress: totals.shippingAddress,
    shippingMethod: totals.shippingMethod,
    itemCount: totals.itemCount,
    unavailable: totals.unavailable,
    taxRatePercent: totals.taxRatePercent,
  };
}

export const cartPayload = () => serializeCart(computeCart());

export function addCartItem({ variantId, quantity = 1 }) {
  const found = findVariant(variantId);
  if (!found || found.product.status !== 'published') {
    fail('NOT_FOUND', 'That item is no longer available.');
  }
  const { variant } = found;
  const existing = state.cart.lines.find((line) => line.variantId === variantId);
  const desired = (existing?.quantity ?? 0) + Number(quantity || 1);

  if (!variant.allowBackorder && desired > variant.inventoryQuantity) {
    fail(
      'CONFLICT',
      variant.inventoryQuantity > 0
        ? `Only ${variant.inventoryQuantity} left in ${variant.title}.`
        : 'That size is out of stock.',
    );
  }

  if (existing) existing.quantity = desired;
  else {
    state.cart.lines.push({
      id: oid(`cartline:${variantId}:${state.cart.lines.length}:${Date.now()}`),
      variantId,
      quantity: Number(quantity || 1),
    });
  }
  return cartPayload();
}

export function updateCartItem(itemId, quantity) {
  const index = state.cart.lines.findIndex((line) => line.id === itemId);
  if (index === -1) fail('NOT_FOUND', 'That item is not in your bag.');
  const next = Number(quantity);

  if (!Number.isFinite(next) || next <= 0) {
    state.cart.lines.splice(index, 1);
    return cartPayload();
  }

  const found = findVariant(state.cart.lines[index].variantId);
  const variant = found?.variant;
  if (variant && !variant.allowBackorder && next > variant.inventoryQuantity) {
    fail('CONFLICT', `Only ${variant.inventoryQuantity} available.`);
  }
  state.cart.lines[index].quantity = next;
  return cartPayload();
}

export function removeCartItem(itemId) {
  const index = state.cart.lines.findIndex((line) => line.id === itemId);
  if (index === -1) fail('NOT_FOUND', 'That item is not in your bag.');
  state.cart.lines.splice(index, 1);
  return cartPayload();
}

export function clearCart() {
  state.cart.lines = [];
  state.cart.discountCode = null;
  state.cart.shippingMethodId = null;
  return cartPayload();
}

export function applyDiscount(code) {
  const normalised = String(code ?? '').trim().toUpperCase();
  if (!normalised) {
    fail('VALIDATION_ERROR', 'Enter a discount code.', [{ field: 'code', message: 'Enter a code.' }]);
  }
  const record = discountByCode(normalised);
  const totals = computeCart({ ...state.cart, discountCode: null });
  const check = evaluateDiscount(record, { subtotal: totals.subtotal });
  if (!check.valid) {
    fail('VALIDATION_ERROR', check.reason, [{ field: 'code', message: check.reason }]);
  }
  state.cart.discountCode = normalised;
  return cartPayload();
}

export function removeDiscount() {
  state.cart.discountCode = null;
  return cartPayload();
}

export function setCartShippingAddress(address) {
  state.cart.shippingAddress = normaliseAddress(address);
  return cartPayload();
}

export function setShippingMethod(optionId) {
  const option = SHIPPING_OPTIONS.find((row) => row.id === optionId);
  if (!option) {
    fail('VALIDATION_ERROR', 'Choose a delivery method', [
      { field: 'optionId', message: 'Unknown option' },
    ]);
  }
  state.cart.shippingMethodId = option.id;
  return cartPayload();
}

export function shippingOptionsPayload() {
  const totals = computeCart();
  return shippingOptionsFor(Math.max(0, totals.subtotal - totals.discountTotal));
}

/* ------------------------------------------------------------------ */
/* Addresses                                                           */
/* ------------------------------------------------------------------ */

function normaliseAddress(address = {}) {
  return {
    label: address.label || '',
    firstName: address.firstName || '',
    lastName: address.lastName || '',
    line1: address.line1 || '',
    line2: address.line2 || '',
    city: address.city || '',
    state: address.state || '',
    postalCode: address.postalCode || '',
    country: address.country || 'IN',
    phone: address.phone || '',
  };
}

export const addressList = () => clone(currentUser().addresses);

export function createAddress(payload = {}) {
  const user = currentUser();
  const address = {
    id: oid(`address:${user.id}:${user.addresses.length}:${Date.now()}`),
    ...normaliseAddress(payload),
    isDefault: Boolean(payload.isDefault) || user.addresses.length === 0,
  };
  if (address.isDefault) user.addresses.forEach((row) => { row.isDefault = false; });
  user.addresses.push(address);
  if (address.isDefault) user.defaultAddressId = address.id;
  return addressList();
}

export function updateAddress(id, payload = {}) {
  const user = currentUser();
  const address = user.addresses.find((row) => row.id === id);
  if (!address) fail('NOT_FOUND', 'We could not find that address.');
  Object.assign(address, normaliseAddress({ ...address, ...payload }));
  if (payload.isDefault) {
    user.addresses.forEach((row) => { row.isDefault = row.id === id; });
    user.defaultAddressId = id;
  }
  return addressList();
}

export function deleteAddress(id) {
  const user = currentUser();
  const index = user.addresses.findIndex((row) => row.id === id);
  if (index === -1) fail('NOT_FOUND', 'We could not find that address.');
  const [removed] = user.addresses.splice(index, 1);
  if (removed.isDefault && user.addresses.length) {
    user.addresses[0].isDefault = true;
    user.defaultAddressId = user.addresses[0].id;
  } else if (!user.addresses.length) {
    user.defaultAddressId = null;
  }
  return addressList();
}

export function setDefaultAddress(id) {
  const user = currentUser();
  if (!user.addresses.some((row) => row.id === id)) {
    fail('NOT_FOUND', 'We could not find that address.');
  }
  user.addresses.forEach((row) => { row.isDefault = row.id === id; });
  user.defaultAddressId = id;
  return addressList();
}

/* ------------------------------------------------------------------ */
/* Checkout & orders                                                   */
/* ------------------------------------------------------------------ */

const CHECKOUT_TTL_MS = 30 * 60 * 1000;

export function createCheckoutSession({ email, shippingAddress, billingAddress, shippingOptionId, notes }) {
  if (!state.cart.lines.length) fail('VALIDATION_ERROR', 'Your bag is empty.');

  state.cart.shippingAddress = normaliseAddress(shippingAddress);
  state.cart.shippingMethodId = shippingOptionId;

  const totals = computeCart();

  if (totals.unavailable.length) {
    fail('CONFLICT', 'Some items in your bag are no longer available.', totals.unavailable);
  }
  const short = totals.items.filter((item) => !item.inStock);
  if (short.length) {
    fail(
      'CONFLICT',
      'Some items are no longer available in the quantity requested.',
      short.map((item) => ({
        variantId: item.variantId,
        title: item.title,
        available: item.inventoryQuantity,
        requested: item.quantity,
      })),
    );
  }
  if (totals.discount?.invalid) {
    fail('VALIDATION_ERROR', totals.discount.reason, [
      { field: 'code', message: totals.discount.reason },
    ]);
  }

  const option = shippingOptionsFor(
    Math.max(0, totals.subtotal - totals.discountTotal),
  ).find((row) => row.id === shippingOptionId);
  if (!option) {
    fail('VALIDATION_ERROR', 'Choose a delivery method', [
      { field: 'shippingOptionId', message: 'Unknown option' },
    ]);
  }

  const checkoutId = `chk_${oid(`checkout:${Date.now()}:${state.checkouts.size}`)}`;
  const expiresAt = new Date(Date.now() + CHECKOUT_TTL_MS).toISOString();

  state.checkouts.set(checkoutId, {
    checkoutId,
    email: String(email ?? '').toLowerCase(),
    shippingAddress: normaliseAddress(shippingAddress),
    billingAddress: normaliseAddress(billingAddress || shippingAddress),
    shippingMethod: { id: option.id, name: option.name, amount: totals.shippingTotal },
    notes: notes || '',
    expiresAt,
  });

  return {
    checkoutId,
    cart: totals,
    totals: {
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      shippingTotal: totals.shippingTotal,
      taxTotal: totals.taxTotal,
      total: totals.total,
    },
    expiresAt,
  };
}

export function completeCheckout({ checkoutId, paymentMethod = 'cod' }) {
  const session = state.checkouts.get(checkoutId);
  if (!session) fail('NOT_FOUND', 'That checkout session has expired. Please try again.');
  if (Date.parse(session.expiresAt) < Date.now()) {
    state.checkouts.delete(checkoutId);
    fail('VALIDATION_ERROR', 'That checkout session has expired. Please try again.');
  }

  const totals = computeCart();
  if (!totals.items.length) fail('VALIDATION_ERROR', 'Your bag is empty.');
  if (totals.unavailable.length) {
    fail('CONFLICT', 'Some items are no longer available.', totals.unavailable);
  }

  // Decrement inventory for real, so the PDP shows the new stock afterwards.
  const lowStock = [];
  for (const item of totals.items) {
    const found = findVariant(item.variantId);
    if (!found) continue;
    found.variant.inventoryQuantity = Math.max(
      0,
      found.variant.inventoryQuantity - item.quantity,
    );
    found.product.salesCount += item.quantity;
    if (found.variant.inventoryQuantity <= found.variant.lowStockThreshold) {
      lowStock.push({
        variantId: found.variant.id,
        sku: found.variant.sku,
        inventoryQuantity: found.variant.inventoryQuantity,
      });
    }
  }

  const user = currentUser();
  const placedAt = new Date().toISOString();
  state.orderSequence += 1;

  const order = {
    id: oid(`order:new:${state.orderSequence}`),
    orderNumber: `DYD-${state.orderSequence}`,
    userId: user.id,
    email: session.email || user.email,
    items: totals.items.map((item) => ({
      id: oid(`orderitem:${state.orderSequence}:${item.variantId}`),
      productId: item.productId,
      variantId: item.variantId,
      title: item.title,
      variantTitle: item.variantTitle,
      sku: item.sku,
      slug: item.slug,
      thumbnail: item.thumbnail,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    subtotal: totals.subtotal,
    discountTotal: totals.discountTotal,
    shippingTotal: totals.shippingTotal,
    taxTotal: totals.taxTotal,
    total: totals.total,
    refundedTotal: 0,
    taxRatePercent: totals.taxRatePercent,
    currency: 'INR',
    discount:
      totals.discount && !totals.discount.invalid
        ? {
            code: totals.discount.code,
            type: totals.discount.type,
            value: totals.discount.value,
            amount: totals.discount.amount,
          }
        : null,
    status: 'pending',
    paymentStatus: 'unpaid',
    fulfillmentStatus: 'unfulfilled',
    paymentMethod,
    payment: { provider: paymentMethod === 'razorpay' ? 'razorpay' : 'cod', orderId: '', paymentId: '', signature: '' },
    shippingAddress: session.shippingAddress,
    billingAddress: session.billingAddress,
    shippingMethod: session.shippingMethod,
    trackingNumber: null,
    trackingUrl: null,
    carrier: null,
    notes: session.notes,
    itemCount: totals.itemCount,
    timeline: [
      {
        id: oid(`timeline:new:${state.orderSequence}`),
        at: placedAt,
        type: 'created',
        message: `Order placed (${paymentMethod === 'cod' ? 'cash on delivery' : 'Razorpay'})`,
        by: 'customer',
      },
    ],
    refunds: [],
    placedAt,
    createdAt: placedAt,
    updatedAt: placedAt,
  };

  state.orders.unshift(order);
  state.checkouts.delete(checkoutId);
  state.cart.lines = [];
  state.cart.discountCode = null;
  state.cart.shippingMethodId = null;

  return { order: clone(order), lowStock };
}

export function listOrders(params = {}) {
  let rows = state.orders.filter((order) => order.userId === currentUser().id);
  if (params.status) rows = rows.filter((order) => order.status === params.status);
  rows = [...rows].sort((a, b) => Date.parse(b.placedAt) - Date.parse(a.placedAt));
  const { items, meta } = paginate(rows, params, 20);
  return { items: clone(items), meta };
}

export function findOrder(id) {
  return (
    state.orders.find(
      (order) => order.id === id || order.orderNumber.toLowerCase() === String(id).toLowerCase(),
    ) ?? null
  );
}

export function cancelOrder(id) {
  const order = findOrder(id);
  if (!order || order.userId !== currentUser().id) {
    fail('NOT_FOUND', 'We could not find that order.');
  }
  if (!['pending', 'confirmed'].includes(order.status)) {
    fail('CONFLICT', 'This order is already being packed and can no longer be cancelled.');
  }
  order.status = 'cancelled';
  order.updatedAt = new Date().toISOString();
  order.timeline = [
    ...order.timeline,
    {
      id: oid(`timeline:cancel:${order.id}`),
      at: order.updatedAt,
      type: 'cancelled',
      message: 'Cancelled at your request — stock returned to the run',
      by: 'customer',
    },
  ];
  // Put the stock back, the way the server's restock does.
  for (const item of order.items) {
    const found = findVariant(item.variantId);
    if (found) found.variant.inventoryQuantity += item.quantity;
  }
  return clone(order);
}

export function trackOrder(orderNumber, email) {
  const order = state.orders.find(
    (row) =>
      row.orderNumber.toUpperCase() === String(orderNumber ?? '').toUpperCase() &&
      row.email.toLowerCase() === String(email ?? '').toLowerCase(),
  );
  if (!order) fail('NOT_FOUND', 'We could not find an order with those details.');
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    fulfillmentStatus: order.fulfillmentStatus,
    paymentStatus: order.paymentStatus,
    placedAt: order.placedAt,
    trackingNumber: order.trackingNumber,
    trackingUrl: order.trackingUrl,
    carrier: order.carrier,
    items: clone(order.items),
    total: order.total,
    currency: order.currency,
    timeline: clone(order.timeline),
    shippingMethod: clone(order.shippingMethod),
  };
}

export const paymentMethods = () => clone(PAYMENT_METHODS);

/* ------------------------------------------------------------------ */
/* Auth & content                                                      */
/* ------------------------------------------------------------------ */

export function updateProfile(payload = {}) {
  const user = currentUser();
  ['firstName', 'lastName', 'phone', 'company'].forEach((field) => {
    if (typeof payload[field] === 'string') user[field] = payload[field];
  });
  if (payload.defaultAddress) {
    user.defaultAddressId = payload.defaultAddress;
    user.addresses.forEach((row) => { row.isDefault = row.id === payload.defaultAddress; });
  }
  return clone(user);
}

export function login({ email }) {
  // Any credentials work in the demo; the email picks the persona if it matches.
  const match = Object.entries(state.users).find(
    ([, user]) => user.email.toLowerCase() === String(email ?? '').toLowerCase(),
  );
  if (match) state.personaKey = match[0];
  return clone(currentUser());
}

export function register(payload = {}) {
  const pending = state.users.pending;
  pending.firstName = payload.firstName || pending.firstName;
  pending.lastName = payload.lastName || pending.lastName;
  pending.email = payload.email || pending.email;
  pending.phone = payload.phone || pending.phone;
  pending.company = payload.company || pending.company;
  pending.applicationReason = payload.reason || pending.applicationReason;
  pending.createdAt = new Date().toISOString();
  return clone(pending);
}

export function contentPage(key) {
  const page = state.pages[key];
  if (!page) fail('NOT_FOUND', `No content page is published for “${key}”.`);
  return clone(page);
}

export const storeSettings = () => clone(state.settings);
export const faqList = () => clone(state.faqs).sort((a, b) => a.position - b.position);

export function submitContact(payload = {}) {
  const message = {
    id: oid(`message:${state.contactMessages.length}:${Date.now()}`),
    name: payload.name || '',
    email: payload.email || '',
    subject: payload.subject || '',
    message: payload.message || '',
    orderNumber: payload.orderNumber || '',
    status: 'new',
    createdAt: new Date().toISOString(),
  };
  state.contactMessages.unshift(message);
  return {
    message: 'Thank you — a member of the client team will reply within one business day.',
    id: message.id,
    receivedAt: message.createdAt,
  };
}
