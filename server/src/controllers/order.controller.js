import { z } from 'zod';
import Order from '../models/Order.js';
import asyncHandler from '../middleware/asyncHandler.js';
import ApiError from '../utils/apiError.js';
import { ok } from '../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../utils/pagination.js';
import { serializeOrder, cancelOrder } from '../services/order.service.js';

export const schemas = {
  cancel: z.object({ reason: z.string().max(500).optional().default('') }).optional().default({}),
  track: z.object({ email: z.string().email('Enter the email used on the order') }),
};

export const listMine = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { userId: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ placedAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  return ok(res, orders.map(serializeOrder), buildMeta({ page, limit, total }));
});

export const getMine = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, userId: req.user._id });
  if (!order) throw ApiError.notFound('We could not find that order.');
  return ok(res, serializeOrder(order));
});

export const cancelMine = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, userId: req.user._id });
  if (!order) throw ApiError.notFound('We could not find that order.');
  await cancelOrder(order, { by: 'customer', reason: req.body?.reason || '' });
  return ok(res, serializeOrder(order));
});

/** Order tracking needs the order number *and* the email it was placed with. */
export const track = asyncHandler(async (req, res) => {
  const order = await Order.findOne({
    orderNumber: String(req.params.orderNumber).toUpperCase(),
    email: String(req.query.email).toLowerCase(),
  });
  if (!order) throw ApiError.notFound('We could not find an order with those details.');
  const data = serializeOrder(order);
  return ok(res, {
    orderNumber: data.orderNumber,
    status: data.status,
    fulfillmentStatus: data.fulfillmentStatus,
    paymentStatus: data.paymentStatus,
    placedAt: data.placedAt,
    trackingNumber: data.trackingNumber,
    trackingUrl: data.trackingUrl,
    carrier: data.carrier,
    items: data.items,
    total: data.total,
    currency: data.currency,
    timeline: data.timeline,
    shippingMethod: data.shippingMethod,
  });
});

export default { schemas, listMine, getMine, cancelMine, track };
