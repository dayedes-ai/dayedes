import { z } from 'zod';
import asyncHandler from '../middleware/asyncHandler.js';
import { ok, created } from '../utils/apiResponse.js';
import { schemas as cartSchemas, resolveCart } from './cart.controller.js';
import { createCheckoutSession, completeCheckout, serializeOrder } from '../services/order.service.js';

export const schemas = {
  session: z.object({
    email: z.string().email('Enter a valid email address'),
    shippingAddress: cartSchemas.address,
    billingAddress: cartSchemas.address.optional(),
    shippingOptionId: z.string().min(1, 'Choose a delivery method'),
    notes: z.string().max(1000).optional().default(''),
  }),
  complete: z.object({
    checkoutId: z.string().min(1),
    paymentMethod: z.enum(['cod', 'razorpay']).default('cod'),
    razorpay: z
      .object({ orderId: z.string().optional(), paymentId: z.string().optional(), signature: z.string().optional() })
      .optional(),
  }),
};

export const session = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  const result = await createCheckoutSession(cart, req.body);
  return ok(res, result);
});

export const complete = asyncHandler(async (req, res) => {
  const { order, lowStock } = await completeCheckout({ ...req.body, user: req.user });
  return created(res, { order: serializeOrder(order), lowStock });
});

export default { schemas, session, complete };
