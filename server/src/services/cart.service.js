import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Discount from '../models/Discount.js';
import Setting from '../models/Setting.js';
import ApiError from '../utils/apiError.js';
import { lineTotal, percentOf } from '../utils/money.js';
import { CURRENCY, SHIPPING_OPTIONS } from '../config/constants.js';

/** Live catalogue snapshot for every line in the cart. */
async function loadVariants(items) {
  const productIds = [...new Set(items.map((i) => String(i.productId)))];
  if (!productIds.length) return new Map();
  const products = await Product.find({ _id: { $in: productIds } }).select(
    'title slug images variants status priceMin currency',
  );
  const map = new Map();
  for (const product of products) {
    for (const variant of product.variants || []) {
      map.set(String(variant._id), { product, variant });
    }
  }
  return map;
}

export async function getOrCreateCart({ userId = null, cartKey = null }) {
  if (!userId && !cartKey) throw ApiError.validation('A cart requires a signed-in user or an x-cart-id header');
  const filter = userId ? { userId, status: 'active' } : { cartKey, status: 'active' };
  let cart = await Cart.findOne(filter).sort({ updatedAt: -1 });
  if (!cart) cart = await Cart.create({ ...filter, items: [] });
  return cart;
}

/** Shipping options with the free-shipping threshold already applied. */
export function shippingOptionsFor(subtotalAfterDiscount, settings) {
  const threshold = settings?.freeShippingThreshold ?? 0;
  return SHIPPING_OPTIONS.map((option) => {
    const free = option.id === 'standard' && threshold > 0 && subtotalAfterDiscount >= threshold;
    return { ...option, amount: free ? 0 : option.amount, isFree: free };
  });
}

function evaluateDiscount(discount, { subtotal, userId, productIds, categoryIds }) {
  if (!discount) return { valid: false, reason: 'That code is not recognised.' };
  if (!discount.isActive) return { valid: false, reason: 'That code is no longer active.' };
  const now = Date.now();
  if (discount.startsAt && discount.startsAt.getTime() > now) return { valid: false, reason: 'That code is not active yet.' };
  if (discount.endsAt && discount.endsAt.getTime() < now) return { valid: false, reason: 'That code has expired.' };
  if (discount.usageLimit !== null && discount.usageLimit !== undefined && discount.usageCount >= discount.usageLimit) {
    return { valid: false, reason: 'That code has reached its usage limit.' };
  }
  if (discount.perCustomerLimit && userId) {
    const used = (discount.usedBy || []).find((u) => String(u.userId) === String(userId));
    if (used && used.count >= discount.perCustomerLimit) {
      return { valid: false, reason: 'You have already used that code.' };
    }
  }
  if (discount.minSubtotal && subtotal < discount.minSubtotal) {
    return { valid: false, reason: 'Your order does not meet the minimum for that code.' };
  }
  const applies = discount.appliesTo?.type || 'all';
  if (applies === 'products') {
    const ids = (discount.appliesTo.ids || []).map(String);
    if (!productIds.some((id) => ids.includes(id))) return { valid: false, reason: 'That code does not apply to these items.' };
  }
  if (applies === 'categories') {
    const ids = (discount.appliesTo.ids || []).map(String);
    if (!categoryIds.some((id) => ids.includes(id))) return { valid: false, reason: 'That code does not apply to these items.' };
  }
  return { valid: true };
}

/**
 * The single pricing engine. Every total in the system — cart, checkout,
 * order — comes from here, computed from live variant prices. Client-supplied
 * amounts are never trusted or even read.
 */
export async function computeCart(cart, { settings = null } = {}) {
  const store = settings || (await Setting.getSingleton());
  const variantMap = await loadVariants(cart.items || []);

  const items = [];
  const unavailable = [];

  for (const item of cart.items || []) {
    const found = variantMap.get(String(item.variantId));
    if (!found || found.product.status !== 'published') {
      unavailable.push({ itemId: String(item._id), variantId: String(item.variantId), reason: 'No longer available' });
      continue;
    }
    const { product, variant } = found;
    const image = variant.image || (product.images || []).find((i) => i.isPrimary)?.url || product.images?.[0]?.url || '';
    items.push({
      id: String(item._id),
      productId: String(product._id),
      variantId: String(variant._id),
      title: product.title,
      variantTitle: variant.title || Object.values(variant.options || {}).join(' / '),
      sku: variant.sku,
      slug: product.slug,
      thumbnail: image,
      options: variant.options || {},
      unitPrice: variant.price,
      compareAtPrice: variant.compareAtPrice ?? null,
      quantity: item.quantity,
      lineTotal: lineTotal(variant.price, item.quantity),
      inventoryQuantity: variant.inventoryQuantity ?? 0,
      allowBackorder: Boolean(variant.allowBackorder),
      inStock: Boolean(variant.allowBackorder) || (variant.inventoryQuantity ?? 0) >= item.quantity,
    });
  }

  const subtotal = items.reduce((acc, i) => acc + i.lineTotal, 0);

  // ---- discount -----------------------------------------------------------
  let discount = null;
  let discountTotal = 0;
  let freeShipping = false;

  if (cart.discountCode) {
    const record = await Discount.findOne({ code: String(cart.discountCode).toUpperCase() });
    const productIds = items.map((i) => i.productId);
    const categoryIds = await categoryIdsFor(productIds);
    const check = evaluateDiscount(record, { subtotal, userId: cart.userId, productIds, categoryIds });
    if (check.valid) {
      if (record.type === 'percentage') discountTotal = percentOf(subtotal, record.value);
      else if (record.type === 'fixed') discountTotal = Math.min(record.value, subtotal);
      else if (record.type === 'free_shipping') freeShipping = true;
      discount = {
        id: String(record._id),
        code: record.code,
        type: record.type,
        value: record.value,
        amount: discountTotal,
        description: record.description || '',
      };
    } else {
      discount = { code: String(cart.discountCode).toUpperCase(), invalid: true, reason: check.reason, amount: 0 };
    }
  }

  const afterDiscount = Math.max(0, subtotal - discountTotal);

  // ---- shipping -----------------------------------------------------------
  const options = shippingOptionsFor(afterDiscount, store);
  const chosen = options.find((o) => o.id === cart.shippingMethodId) || null;
  const shippingTotal = chosen ? (freeShipping ? 0 : chosen.amount) : 0;
  const shippingMethod = chosen ? { id: chosen.id, name: chosen.name, amount: shippingTotal } : null;

  // ---- tax ----------------------------------------------------------------
  const taxRatePercent = store.taxRatePercent ?? 0;
  const taxTotal = percentOf(afterDiscount, taxRatePercent);

  const total = afterDiscount + shippingTotal + taxTotal;

  return {
    id: String(cart._id),
    items,
    unavailable,
    subtotal,
    discountTotal,
    shippingTotal,
    taxTotal,
    total,
    taxRatePercent,
    currency: cart.currency || CURRENCY,
    discount,
    freeShipping,
    shippingAddress: cart.shippingAddress ? plainAddress(cart.shippingAddress) : null,
    shippingMethod,
    shippingOptions: options,
    itemCount: items.reduce((acc, i) => acc + i.quantity, 0),
    updatedAt: cart.updatedAt,
  };
}

async function categoryIdsFor(productIds) {
  if (!productIds.length) return [];
  const rows = await Product.find({ _id: { $in: productIds } }).select('category');
  return rows.map((r) => (r.category ? String(r.category) : '')).filter(Boolean);
}

export function plainAddress(address) {
  if (!address) return null;
  const a = typeof address.toObject === 'function' ? address.toObject() : address;
  return {
    label: a.label || '',
    firstName: a.firstName || '',
    lastName: a.lastName || '',
    line1: a.line1 || '',
    line2: a.line2 || '',
    city: a.city || '',
    state: a.state || '',
    postalCode: a.postalCode || '',
    country: a.country || 'IN',
    phone: a.phone || '',
  };
}

/** Add a variant, merging with an existing line and respecting stock. */
export async function addItem(cart, { variantId, quantity }) {
  const product = await Product.findOne({ 'variants._id': variantId, status: 'published' });
  if (!product) throw ApiError.notFound('That item is no longer available.');
  const variant = product.variants.id(variantId);
  if (!variant) throw ApiError.notFound('That item is no longer available.');

  const existing = (cart.items || []).find((i) => String(i.variantId) === String(variantId));
  const desired = (existing?.quantity || 0) + quantity;

  if (!variant.allowBackorder && desired > (variant.inventoryQuantity ?? 0)) {
    throw new ApiError(
      'CONFLICT',
      variant.inventoryQuantity > 0
        ? `Only ${variant.inventoryQuantity} left in ${variant.title || 'this size'}.`
        : 'That size is out of stock.',
    );
  }

  if (existing) existing.quantity = desired;
  else cart.items.push({ productId: product._id, variantId: variant._id, quantity });

  await cart.save();
  return cart;
}

export async function updateItem(cart, itemId, quantity) {
  const item = cart.items.id(itemId);
  if (!item) throw ApiError.notFound('That item is not in your bag.');
  if (quantity <= 0) {
    item.deleteOne();
  } else {
    const product = await Product.findOne({ 'variants._id': item.variantId });
    const variant = product?.variants?.id(item.variantId);
    if (variant && !variant.allowBackorder && quantity > (variant.inventoryQuantity ?? 0)) {
      throw new ApiError('CONFLICT', `Only ${variant.inventoryQuantity} available.`);
    }
    item.quantity = quantity;
  }
  await cart.save();
  return cart;
}

export async function removeItem(cart, itemId) {
  const item = cart.items.id(itemId);
  if (!item) throw ApiError.notFound('That item is not in your bag.');
  item.deleteOne();
  await cart.save();
  return cart;
}

export async function clearCart(cart) {
  cart.items = [];
  cart.discountCode = null;
  cart.shippingMethodId = null;
  cart.checkout = null;
  await cart.save();
  return cart;
}

/** Validate then attach a discount code. Throws with a human reason if invalid. */
export async function applyDiscountCode(cart, code) {
  const normalised = String(code || '').trim().toUpperCase();
  const record = await Discount.findOne({ code: normalised });
  const totals = await computeCart({ ...cart.toObject(), discountCode: null, _id: cart._id }, {});
  const productIds = totals.items.map((i) => i.productId);
  const categoryIds = await categoryIdsFor(productIds);
  const check = evaluateDiscount(record, { subtotal: totals.subtotal, userId: cart.userId, productIds, categoryIds });
  if (!check.valid) throw ApiError.validation(check.reason, [{ field: 'code', message: check.reason }]);
  cart.discountCode = normalised;
  await cart.save();
  return cart;
}

export async function setShippingMethod(cart, optionId) {
  const option = SHIPPING_OPTIONS.find((o) => o.id === optionId);
  if (!option) throw ApiError.validation('Unknown shipping option', [{ field: 'optionId', message: 'Unknown option' }]);
  cart.shippingMethodId = option.id;
  await cart.save();
  return cart;
}

export async function setShippingAddress(cart, address) {
  cart.shippingAddress = address;
  await cart.save();
  return cart;
}

/** Public cart payload, exactly as the contract defines it. */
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

export default {
  getOrCreateCart,
  computeCart,
  serializeCart,
  addItem,
  updateItem,
  removeItem,
  clearCart,
  applyDiscountCode,
  setShippingMethod,
  setShippingAddress,
  shippingOptionsFor,
  plainAddress,
};
