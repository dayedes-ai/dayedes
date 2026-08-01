import crypto from 'node:crypto';
import env, { isRazorpayConfigured } from '../config/env.js';
import logger from '../config/logger.js';
import ApiError from '../utils/apiError.js';
import Order from '../models/Order.js';

const API_BASE = 'https://api.razorpay.com/v1';

/**
 * Single flag the whole app reads. Enabling Razorpay in production is purely
 * a matter of setting RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET — no code change.
 * The REST API is called with global fetch, so the `razorpay` SDK is not a
 * dependency of this project.
 */
export const isRazorpayEnabled = () => isRazorpayConfigured();

export const status = () => (isRazorpayEnabled() ? 'configured' : 'disabled');

const authHeader = () =>
  `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}`;

const STUB = (message) => ({
  stub: true,
  enabled: false,
  message,
});

/** Create a Razorpay order for an amount in paise. */
export async function createOrder({ amount, currency = 'INR', receipt, notes = {} }) {
  if (!isRazorpayEnabled()) {
    return STUB('Razorpay is not configured on this environment. Complete the order with Cash on Delivery, or add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable online payments.');
  }
  const response = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: { Authorization: authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, currency, receipt, notes, payment_capture: 1 }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    logger.error('razorpay order failed', { status: response.status, error: payload?.error?.description });
    throw new ApiError('SERVER_ERROR', payload?.error?.description || 'Could not create the payment order.');
  }
  return {
    stub: false,
    enabled: true,
    keyId: env.RAZORPAY_KEY_ID,
    orderId: payload.id,
    amount: payload.amount,
    currency: payload.currency,
    receipt: payload.receipt,
  };
}

/**
 * HMAC-SHA256 of `${razorpay_order_id}|${razorpay_payment_id}` keyed with the
 * API secret — the real algorithm, implemented now so wiring keys is enough.
 */
export function verifySignature({ razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature }) {
  if (!isRazorpayEnabled()) return { verified: false, stub: true, reason: 'Razorpay is not configured' };
  if (!orderId || !paymentId || !signature) return { verified: false, stub: false, reason: 'Missing signature fields' };
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return { verified: timingSafeEqualHex(expected, signature), stub: false };
}

/** Webhook payloads are signed with the webhook secret over the raw body. */
export function verifyWebhookSignature(rawBody, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return { verified: false, stub: true, reason: 'Webhook secret not configured' };
  if (!rawBody || !signature) return { verified: false, stub: false, reason: 'Missing raw body or signature' };
  const expected = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');
  return { verified: timingSafeEqualHex(expected, signature), stub: false };
}

function timingSafeEqualHex(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Apply a verified webhook event to the matching order.
 * Returns a description of what changed so the route can answer 200 quickly.
 */
export async function handleWebhook({ rawBody, signature }) {
  const check = verifyWebhookSignature(rawBody, signature);
  if (!check.verified) {
    if (check.stub) return { handled: false, stub: true, message: 'Razorpay webhooks are not configured.' };
    throw ApiError.forbidden('Invalid webhook signature');
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw ApiError.validation('Webhook body is not valid JSON');
  }

  const entity = event?.payload?.payment?.entity || event?.payload?.order?.entity || {};
  const rpOrderId = entity.order_id || entity.id;
  if (!rpOrderId) return { handled: false, message: 'No order reference on the event' };

  const order = await Order.findOne({ 'payment.orderId': rpOrderId });
  if (!order) return { handled: false, message: `No local order for ${rpOrderId}` };

  switch (event.event) {
    case 'payment.captured':
      order.paymentStatus = 'paid';
      if (order.status === 'pending') order.status = 'confirmed';
      order.payment.paymentId = entity.id || order.payment.paymentId;
      order.timeline.push({ type: 'payment', message: 'Payment captured via Razorpay', by: 'razorpay' });
      break;
    case 'payment.authorized':
      order.paymentStatus = 'authorized';
      order.payment.paymentId = entity.id || order.payment.paymentId;
      order.timeline.push({ type: 'payment', message: 'Payment authorised via Razorpay', by: 'razorpay' });
      break;
    case 'payment.failed':
      order.paymentStatus = 'failed';
      order.timeline.push({ type: 'payment', message: 'Payment failed', by: 'razorpay' });
      break;
    case 'refund.processed':
      order.paymentStatus = 'refunded';
      order.timeline.push({ type: 'payment', message: 'Refund processed', by: 'razorpay' });
      break;
    default:
      return { handled: false, message: `Ignored event ${event.event}` };
  }

  await order.save();
  return { handled: true, event: event.event, orderNumber: order.orderNumber };
}

export function paymentMethods() {
  return [
    { id: 'cod', label: 'Cash on delivery', enabled: true },
    { id: 'razorpay', label: 'Card / UPI / Netbanking', enabled: isRazorpayEnabled() },
  ];
}

export default { isRazorpayEnabled, createOrder, verifySignature, verifyWebhookSignature, handleWebhook, paymentMethods, status };
