import { z } from 'zod';
import Setting from '../models/Setting.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import {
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
} from '../services/cart.service.js';

export const schemas = {
  addItem: z.object({
    variantId: z.string().min(1, 'A variant is required'),
    quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(50).default(1),
  }),
  updateItem: z.object({ quantity: z.coerce.number().int().min(0).max(50) }),
  discount: z.object({ code: z.string().min(1, 'Enter a code').max(50) }),
  shippingMethod: z.object({ optionId: z.string().min(1) }),
  address: z.object({
    label: z.string().max(40).optional().default(''),
    firstName: z.string().max(80).optional().default(''),
    lastName: z.string().max(80).optional().default(''),
    line1: z.string().min(1, 'Address line 1 is required').max(200),
    line2: z.string().max(200).optional().default(''),
    city: z.string().min(1, 'City is required').max(80),
    state: z.string().min(1, 'State is required').max(80),
    postalCode: z.string().min(4, 'Enter a valid postcode').max(12),
    country: z.string().max(2).optional().default('IN'),
    phone: z.string().max(30).optional().default(''),
  }),
};

/** Signed-in customers get their own cart; anonymous clients may pass x-cart-id. */
export async function resolveCart(req) {
  return getOrCreateCart({
    userId: req.user?._id || null,
    cartKey: req.user ? null : req.headers['x-cart-id'] || null,
  });
}

const respond = async (res, cart) => ok(res, serializeCart(await computeCart(cart)));

export const getCart = asyncHandler(async (req, res) => respond(res, await resolveCart(req)));

export const postItem = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  await addItem(cart, req.body);
  return respond(res, cart);
});

export const patchItem = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  await updateItem(cart, req.params.itemId, req.body.quantity);
  return respond(res, cart);
});

export const deleteItem = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  await removeItem(cart, req.params.itemId);
  return respond(res, cart);
});

export const clear = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  await clearCart(cart);
  return respond(res, cart);
});

export const applyDiscount = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  await applyDiscountCode(cart, req.body.code);
  return respond(res, cart);
});

export const removeDiscount = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  cart.discountCode = null;
  await cart.save();
  return respond(res, cart);
});

export const putShippingAddress = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  await setShippingAddress(cart, req.body);
  return respond(res, cart);
});

export const getShippingOptions = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  const settings = await Setting.getSingleton();
  const totals = await computeCart(cart, { settings });
  return ok(res, shippingOptionsFor(Math.max(0, totals.subtotal - totals.discountTotal), settings));
});

export const putShippingMethod = asyncHandler(async (req, res) => {
  const cart = await resolveCart(req);
  await setShippingMethod(cart, req.body.optionId);
  return respond(res, cart);
});

export default {
  schemas,
  getCart,
  postItem,
  patchItem,
  deleteItem,
  clear,
  applyDiscount,
  removeDiscount,
  putShippingAddress,
  getShippingOptions,
  putShippingMethod,
  resolveCart,
};
