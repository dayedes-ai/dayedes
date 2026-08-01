import { z } from 'zod';
import Order from '../../models/Order.js';
import asyncHandler from '../../middleware/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { ok } from '../../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import { escapeRegex } from '../../utils/sanitize.js';
import { serializeOrder, changeStatus, refundOrder, invoicePayload } from '../../services/order.service.js';
import { record } from '../../services/activity.service.js';
import { ORDER_STATUS, PAYMENT_STATUS, FULFILLMENT_STATUS } from '../../config/constants.js';

export const schemas = {
  status: z.object({ status: z.enum(ORDER_STATUS), note: z.string().max(500).optional().default('') }),
  fulfillment: z.object({
    fulfillmentStatus: z.enum(FULFILLMENT_STATUS),
    trackingNumber: z.string().max(120).optional(),
    carrier: z.string().max(120).optional(),
    trackingUrl: z.string().max(500).optional(),
  }),
  refund: z.object({
    amount: z.coerce.number().int().positive('Refund amount must be greater than zero'),
    reason: z.string().max(500).optional().default(''),
  }),
  note: z.object({ message: z.string().min(1, 'Write a note').max(2000) }),
};

export const list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25 });
  const filter = {};
  const q = req.query.q;
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ orderNumber: rx }, { email: rx }, { 'shippingAddress.firstName': rx }, { 'shippingAddress.lastName': rx }];
  }
  if (req.query.status && ORDER_STATUS.includes(req.query.status)) filter.status = req.query.status;
  if (req.query.paymentStatus && PAYMENT_STATUS.includes(req.query.paymentStatus)) filter.paymentStatus = req.query.paymentStatus;
  if (req.query.fulfillmentStatus && FULFILLMENT_STATUS.includes(req.query.fulfillmentStatus)) {
    filter.fulfillmentStatus = req.query.fulfillmentStatus;
  }
  if (req.query.from || req.query.to) {
    filter.placedAt = {};
    if (req.query.from) filter.placedAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.placedAt.$lte = new Date(req.query.to);
  }
  const minTotal = Number.parseInt(req.query.minTotal, 10);
  const maxTotal = Number.parseInt(req.query.maxTotal, 10);
  if (Number.isFinite(minTotal) || Number.isFinite(maxTotal)) {
    filter.total = {};
    if (Number.isFinite(minTotal)) filter.total.$gte = minTotal;
    if (Number.isFinite(maxTotal)) filter.total.$lte = maxTotal;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ placedAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  return ok(res, orders.map(serializeOrder), buildMeta({ page, limit, total }));
});

export const detail = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('That order does not exist.');
  return ok(res, serializeOrder(order));
});

export const patchStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('That order does not exist.');
  await changeStatus(order, req.body.status, { note: req.body.note, by: req.user.email });
  await record(req, 'order.status.changed', 'order', order._id, { status: req.body.status });
  return ok(res, serializeOrder(order));
});

export const patchFulfillment = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('That order does not exist.');
  order.fulfillmentStatus = req.body.fulfillmentStatus;
  if (req.body.trackingNumber !== undefined) order.trackingNumber = req.body.trackingNumber;
  if (req.body.carrier !== undefined) order.carrier = req.body.carrier;
  if (req.body.trackingUrl !== undefined) order.trackingUrl = req.body.trackingUrl;
  if (req.body.fulfillmentStatus === 'fulfilled' && ['pending', 'confirmed', 'processing'].includes(order.status)) {
    order.status = 'shipped';
  }
  order.timeline.push({
    type: 'fulfillment',
    message: `Fulfillment set to ${req.body.fulfillmentStatus}${req.body.trackingNumber ? ` (${req.body.trackingNumber})` : ''}`,
    by: req.user.email,
  });
  await order.save();
  await record(req, 'order.fulfillment.changed', 'order', order._id, req.body);
  return ok(res, serializeOrder(order));
});

export const refund = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('That order does not exist.');
  await refundOrder(order, { amount: req.body.amount, reason: req.body.reason, by: req.user.email });
  await record(req, 'order.refunded', 'order', order._id, { amount: req.body.amount });
  return ok(res, serializeOrder(order));
});

export const note = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('That order does not exist.');
  order.timeline.push({ type: 'note', message: req.body.message, by: req.user.email });
  await order.save();
  await record(req, 'order.note.added', 'order', order._id);
  return ok(res, serializeOrder(order));
});

export const invoice = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('That order does not exist.');
  return ok(res, await invoicePayload(order));
});

export default { schemas, list, detail, patchStatus, patchFulfillment, refund, note, invoice };
