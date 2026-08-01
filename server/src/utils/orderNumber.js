import Counter from '../models/Counter.js';

export const ORDER_COUNTER_KEY = 'orderNumber';
export const ORDER_NUMBER_BASE = 100000;

/**
 * DYD-100001, DYD-100002, … Sequence comes from an atomic $inc on the
 * Counter collection so two concurrent checkouts can never collide.
 */
export async function nextOrderNumber() {
  const seq = await Counter.next(ORDER_COUNTER_KEY);
  return `DYD-${ORDER_NUMBER_BASE + seq}`;
}

export default nextOrderNumber;
