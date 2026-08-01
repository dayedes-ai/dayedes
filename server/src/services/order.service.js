import { nanoid } from 'nanoid';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Discount from '../models/Discount.js';
import Product from '../models/Product.js';
import Setting from '../models/Setting.js';
import ApiError from '../utils/apiError.js';
import { nextOrderNumber } from '../utils/orderNumber.js';
import { computeCart, plainAddress, shippingOptionsFor } from './cart.service.js';
import { decrementStock, restockStock, withInventoryTransaction } from './inventory.service.js';
import { sendMail, templates } from './mail.service.js';
import { CANCELLABLE_STATUSES, CURRENCY } from '../config/constants.js';
import logger from '../config/logger.js';

const CHECKOUT_TTL_MS = 30 * 60 * 1000;

/** Contract-shaped order. */
export function serializeOrder(order) {
  if (!order) return null;
  const o = typeof order.toObject === 'function' ? order.toObject() : order;
  return {
    id: String(o._id),
    orderNumber: o.orderNumber,
    userId: o.userId ? String(o.userId) : null,
    email: o.email,
    items: (o.items || []).map((i) => ({
      id: String(i._id),
      productId: i.productId ? String(i.productId) : null,
      variantId: i.variantId ? String(i.variantId) : null,
      title: i.title,
      variantTitle: i.variantTitle || '',
      sku: i.sku || '',
      slug: i.slug || '',
      thumbnail: i.thumbnail || '',
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
    })),
    subtotal: o.subtotal,
    discountTotal: o.discountTotal || 0,
    shippingTotal: o.shippingTotal || 0,
    taxTotal: o.taxTotal || 0,
    total: o.total,
    refundedTotal: o.refundedTotal || 0,
    currency: o.currency || CURRENCY,
    discount: o.discount || null,
    status: o.status,
    paymentStatus: o.paymentStatus,
    fulfillmentStatus: o.fulfillmentStatus,
    paymentMethod: o.paymentMethod,
    payment: {
      provider: o.payment?.provider || '',
      orderId: o.payment?.orderId || '',
      paymentId: o.payment?.paymentId || '',
      signature: o.payment?.signature ? 'verified' : '',
    },
    shippingAddress: plainAddress(o.shippingAddress) || {},
    billingAddress: plainAddress(o.billingAddress) || {},
    shippingMethod: {
      id: o.shippingMethod?.id || '',
      name: o.shippingMethod?.name || '',
      amount: o.shippingMethod?.amount || 0,
    },
    trackingNumber: o.trackingNumber || null,
    trackingUrl: o.trackingUrl || null,
    carrier: o.carrier || null,
    notes: o.notes || '',
    itemCount: (o.items || []).reduce((acc, i) => acc + i.quantity, 0),
    timeline: (o.timeline || []).map((t) => ({
      id: String(t._id),
      at: t.at,
      type: t.type,
      message: t.message,
      by: t.by || 'system',
    })),
    refunds: (o.refunds || []).map((r) => ({ id: String(r._id), amount: r.amount, reason: r.reason, at: r.at, by: r.by })),
    placedAt: o.placedAt,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

/**
 * Phase 1 of checkout. Validates stock, recomputes every total from live
 * prices and freezes them onto the cart with a short-lived checkout id.
 * Nothing is written to inventory here.
 */
export async function createCheckoutSession(cart, { email, shippingAddress, billingAddress, shippingOptionId, notes }) {
  const settings = await Setting.getSingleton();

  if (!cart.items?.length) throw ApiError.validation('Your bag is empty.');

  cart.shippingAddress = shippingAddress;
  cart.shippingMethodId = shippingOptionId;
  await cart.save();

  const totals = await computeCart(cart, { settings });

  if (totals.unavailable.length) {
    throw new ApiError('CONFLICT', 'Some items in your bag are no longer available.', totals.unavailable);
  }
  const shortLines = totals.items.filter((i) => !i.inStock);
  if (shortLines.length) {
    throw new ApiError(
      'CONFLICT',
      'Some items are no longer available in the quantity requested.',
      shortLines.map((i) => ({ variantId: i.variantId, title: i.title, available: i.inventoryQuantity, requested: i.quantity })),
    );
  }
  if (totals.discount?.invalid) {
    throw ApiError.validation(totals.discount.reason, [{ field: 'code', message: totals.discount.reason }]);
  }

  const option = shippingOptionsFor(Math.max(0, totals.subtotal - totals.discountTotal), settings).find(
    (o) => o.id === shippingOptionId,
  );
  if (!option) throw ApiError.validation('Choose a delivery method', [{ field: 'shippingOptionId', message: 'Unknown option' }]);

  const checkoutId = `chk_${nanoid(20)}`;
  cart.checkout = {
    checkoutId,
    email: String(email).toLowerCase(),
    shippingAddress,
    billingAddress: billingAddress || shippingAddress,
    shippingMethod: { id: option.id, name: option.name, amount: totals.shippingTotal },
    notes: notes || '',
    totals: {
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      shippingTotal: totals.shippingTotal,
      taxTotal: totals.taxTotal,
      total: totals.total,
    },
    expiresAt: new Date(Date.now() + CHECKOUT_TTL_MS),
  };
  await cart.save();

  return { checkoutId, cart: totals, totals: cart.checkout.totals, expiresAt: cart.checkout.expiresAt };
}

/**
 * Phase 2. Re-prices everything again (the session may be minutes old),
 * decrements inventory atomically and writes the order.
 */
export async function completeCheckout({ checkoutId, paymentMethod = 'cod', razorpay = null, user = null }) {
  const cart = await Cart.findOne({ 'checkout.checkoutId': checkoutId, status: 'active' });
  if (!cart) throw ApiError.notFound('That checkout session has expired. Please try again.');
  if (cart.checkout?.expiresAt && cart.checkout.expiresAt.getTime() < Date.now()) {
    throw ApiError.validation('That checkout session has expired. Please try again.');
  }
  if (user && cart.userId && String(cart.userId) !== String(user._id)) {
    throw ApiError.forbidden('That checkout session belongs to another account.');
  }

  const settings = await Setting.getSingleton();
  // Re-price from live data — the frozen totals are never trusted for money.
  const totals = await computeCart(cart, { settings });
  if (totals.unavailable.length) throw new ApiError('CONFLICT', 'Some items are no longer available.', totals.unavailable);

  const lines = totals.items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity }));

  const orderNumber = await nextOrderNumber();

  const result = await withInventoryTransaction(async (session) => {
    const { lowStock } = await decrementStock(lines, { session });

    const [order] = await Order.create(
      [
        {
          orderNumber,
          userId: cart.userId || user?._id || null,
          email: cart.checkout.email || user?.email,
          items: totals.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            title: i.title,
            variantTitle: i.variantTitle,
            sku: i.sku,
            slug: i.slug,
            thumbnail: i.thumbnail,
            unitPrice: i.unitPrice,
            quantity: i.quantity,
            lineTotal: i.lineTotal,
          })),
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          shippingTotal: totals.shippingTotal,
          taxTotal: totals.taxTotal,
          total: totals.total,
          taxRatePercent: totals.taxRatePercent,
          currency: totals.currency,
          discount: totals.discount && !totals.discount.invalid
            ? {
                code: totals.discount.code,
                type: totals.discount.type,
                value: totals.discount.value,
                amount: totals.discount.amount,
              }
            : null,
          status: paymentMethod === 'razorpay' && razorpay?.paymentId ? 'confirmed' : 'pending',
          paymentStatus: paymentMethod === 'razorpay' && razorpay?.paymentId ? 'paid' : 'unpaid',
          fulfillmentStatus: 'unfulfilled',
          paymentMethod,
          payment: {
            provider: paymentMethod === 'razorpay' ? 'razorpay' : 'cod',
            orderId: razorpay?.orderId || '',
            paymentId: razorpay?.paymentId || '',
            signature: razorpay?.signature || '',
          },
          shippingAddress: cart.checkout.shippingAddress,
          billingAddress: cart.checkout.billingAddress || cart.checkout.shippingAddress,
          shippingMethod: cart.checkout.shippingMethod,
          notes: cart.checkout.notes || '',
          cartId: cart._id,
          timeline: [
            { type: 'created', message: `Order placed (${paymentMethod === 'cod' ? 'cash on delivery' : 'Razorpay'})`, by: 'customer' },
          ],
          placedAt: new Date(),
        },
      ],
      session ? { session } : {},
    );

    // Increment salesCount so `sort=popular` and the reports have real data.
    for (const line of totals.items) {
      // eslint-disable-next-line no-await-in-loop
      await Product.updateOne(
        { _id: line.productId },
        { $inc: { salesCount: line.quantity } },
        session ? { session } : {},
      );
    }

    cart.status = 'completed';
    cart.completedAt = new Date();
    cart.orderId = order._id;
    cart.checkout = null;
    await cart.save(session ? { session } : {});

    return { order, lowStock };
  });

  if (totals.discount && !totals.discount.invalid) {
    await recordDiscountUsage(totals.discount.code, cart.userId);
  }

  if (result.lowStock?.length) {
    logger.warn('low stock after order', { orderNumber, variants: result.lowStock.map((l) => l.sku) });
  }

  await sendMail({ to: result.order.email, ...templates.orderConfirmation(result.order) }).catch(() => {});

  return { order: result.order, lowStock: result.lowStock || [] };
}

async function recordDiscountUsage(code, userId) {
  const discount = await Discount.findOne({ code });
  if (!discount) return;
  discount.usageCount = (discount.usageCount || 0) + 1;
  if (userId) {
    const entry = (discount.usedBy || []).find((u) => String(u.userId) === String(userId));
    if (entry) entry.count += 1;
    else discount.usedBy.push({ userId, count: 1 });
  }
  await discount.save();
}

/** Customer-initiated cancellation. Restocks everything. */
export async function cancelOrder(order, { by = 'customer', reason = '' } = {}) {
  if (!CANCELLABLE_STATUSES.includes(order.status)) {
    throw new ApiError('CONFLICT', `An order that is ${order.status} can no longer be cancelled.`);
  }
  await restockIfNeeded(order);
  order.status = 'cancelled';
  order.cancelledAt = new Date();
  if (order.paymentStatus === 'paid') order.paymentStatus = 'refunded';
  order.timeline.push({ type: 'cancelled', message: reason ? `Order cancelled — ${reason}` : 'Order cancelled', by });
  await order.save();
  return order;
}

export async function restockIfNeeded(order) {
  if (order.inventoryRestocked) return false;
  const lines = (order.items || []).map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity }));
  if (!lines.length) return false;
  await restockStock(lines);
  order.inventoryRestocked = true;
  order.timeline.push({ type: 'inventory', message: 'Stock returned to inventory', by: 'system' });
  return true;
}

/** Admin status transition with the inventory side effects handled. */
export async function changeStatus(order, status, { note = '', by = 'admin' } = {}) {
  const previous = order.status;
  if (previous === status) return order;

  if (['cancelled', 'refunded'].includes(status)) {
    await restockIfNeeded(order);
    if (status === 'cancelled') order.cancelledAt = new Date();
    if (status === 'refunded') {
      order.paymentStatus = 'refunded';
      order.refundedTotal = order.total;
    }
  }
  if (status === 'delivered' && order.paymentMethod === 'cod' && order.paymentStatus === 'unpaid') {
    order.paymentStatus = 'paid';
  }
  if (status === 'shipped' && order.fulfillmentStatus === 'unfulfilled') order.fulfillmentStatus = 'fulfilled';

  order.status = status;
  order.timeline.push({ type: 'status', message: note || `Status changed from ${previous} to ${status}`, by });
  await order.save();
  await sendMail({ to: order.email, ...templates.orderStatus(order) }).catch(() => {});
  return order;
}

export async function refundOrder(order, { amount, reason = '', by = 'admin' }) {
  const refundable = order.total - (order.refundedTotal || 0);
  if (amount > refundable) {
    throw ApiError.validation(`Only ${refundable} paise remain refundable on this order.`, [
      { field: 'amount', message: 'Exceeds the refundable balance' },
    ]);
  }
  order.refunds.push({ amount, reason, by });
  order.refundedTotal = (order.refundedTotal || 0) + amount;
  order.paymentStatus = order.refundedTotal >= order.total ? 'refunded' : 'partially_refunded';
  if (order.refundedTotal >= order.total) {
    order.status = 'refunded';
    await restockIfNeeded(order);
  }
  order.timeline.push({ type: 'refund', message: `Refunded ${amount} paise${reason ? ` — ${reason}` : ''}`, by });
  await order.save();
  return order;
}

/** PDF-ready invoice payload for the admin. */
export async function invoicePayload(order) {
  const settings = await Setting.getSingleton();
  const data = serializeOrder(order);
  return {
    invoiceNumber: `INV-${data.orderNumber.replace('DYD-', '')}`,
    issuedAt: data.placedAt,
    store: {
      name: settings.storeName,
      legalEntityName: settings.legalEntityName,
      gstin: settings.gstin,
      cin: settings.cin,
      addressLines: settings.addressLines,
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
      logoUrl: settings.logoUrl,
    },
    order: data,
    taxRatePercent: order.taxRatePercent ?? settings.taxRatePercent,
    amountInWords: null,
  };
}

export default {
  serializeOrder,
  createCheckoutSession,
  completeCheckout,
  cancelOrder,
  changeStatus,
  refundOrder,
  invoicePayload,
  restockIfNeeded,
};
