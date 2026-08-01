import { z } from 'zod';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import asyncHandler from '../middleware/asyncHandler.js';
import ApiError from '../utils/apiError.js';
import { ok } from '../utils/apiResponse.js';
import razorpay from '../services/razorpay.service.js';

export const schemas = {
  order: z.object({ checkoutId: z.string().min(1) }),
  verify: z.object({
    razorpay_order_id: z.string().min(1),
    razorpay_payment_id: z.string().min(1),
    razorpay_signature: z.string().min(1),
  }),
};

export const methods = asyncHandler(async (_req, res) => ok(res, razorpay.paymentMethods()));

/** Creates a Razorpay order for a frozen checkout, or reports the stub state. */
export const createOrder = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ 'checkout.checkoutId': req.body.checkoutId, status: 'active' });
  if (!cart) throw ApiError.notFound('That checkout session has expired. Please try again.');

  const amount = cart.checkout.totals.total;
  const result = await razorpay.createOrder({
    amount,
    currency: cart.currency || 'INR',
    receipt: req.body.checkoutId,
    notes: { checkoutId: req.body.checkoutId, email: cart.checkout.email },
  });

  return ok(res, { ...result, amount, currency: cart.currency || 'INR', checkoutId: req.body.checkoutId });
});

export const verify = asyncHandler(async (req, res) => {
  const result = razorpay.verifySignature(req.body);
  if (result.stub) {
    return ok(res, { stub: true, verified: false, message: 'Razorpay is not configured on this environment.' });
  }
  if (!result.verified) throw ApiError.forbidden('Payment signature could not be verified.');

  const order = await Order.findOne({ 'payment.orderId': req.body.razorpay_order_id });
  if (order && order.paymentStatus !== 'paid') {
    order.paymentStatus = 'paid';
    if (order.status === 'pending') order.status = 'confirmed';
    order.payment.paymentId = req.body.razorpay_payment_id;
    order.payment.signature = req.body.razorpay_signature;
    order.timeline.push({ type: 'payment', message: 'Payment verified', by: 'razorpay' });
    await order.save();
  }

  return ok(res, { verified: true, stub: false, orderNumber: order?.orderNumber || null });
});

/** Raw body is preserved for this route only, so the HMAC can be checked. */
export const webhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const result = await razorpay.handleWebhook({ rawBody: req.body, signature });
  return ok(res, result);
});

export default { schemas, methods, createOrder, verify, webhook };
