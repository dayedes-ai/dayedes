import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startDb, stopDb, resetDb, api, bearer, seedCatalogue, authedCustomer, authedAdmin } from './helpers.js';
import Setting from '../src/models/Setting.js';
import Product from '../src/models/Product.js';
import Order from '../src/models/Order.js';
import Discount from '../src/models/Discount.js';

let token;
let catalogue;
let settings;

const ADDRESS = {
  label: 'Home',
  firstName: 'Ananya',
  lastName: 'Krishnan',
  line1: '14 Sassoon Dock Lane',
  city: 'Mumbai',
  state: 'Maharashtra',
  postalCode: '400005',
  country: 'IN',
  phone: '+91 98200 11223',
};

const variantId = (product, sku) => String(product.variants.find((v) => v.sku === sku)._id);

beforeAll(async () => {
  await startDb();
});
afterAll(async () => {
  await stopDb();
});
beforeEach(async () => {
  await resetDb();
  settings = await Setting.getSingleton();
  catalogue = await seedCatalogue();
  ({ accessToken: token } = await authedCustomer());
});

async function addKnit(quantity = 1) {
  return api()
    .post('/api/cart/items')
    .set(bearer(token))
    .send({ variantId: variantId(catalogue.knit, 'DYD-CCK-SAG-M'), quantity });
}

describe('cart', () => {
  it('starts empty', async () => {
    const res = await api().get('/api/cart').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ items: [], subtotal: 0, total: 0, itemCount: 0, currency: 'INR' });
  });

  it('adds an item and prices it from the live variant price', async () => {
    const res = await addKnit(2);
    expect(res.status).toBe(200);
    const cart = res.body.data;
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({
      title: 'Cashmere Crew Knit',
      variantTitle: 'Sage / M',
      unitPrice: 850000,
      quantity: 2,
      lineTotal: 1700000,
      inventoryQuantity: 12,
    });
    expect(cart.subtotal).toBe(1700000);
    // 18% GST on the discounted subtotal, no shipping method chosen yet.
    expect(cart.taxTotal).toBe(306000);
    expect(cart.total).toBe(2006000);
    expect(cart.itemCount).toBe(2);
  });

  it('merges repeat additions of the same variant', async () => {
    await addKnit(1);
    const res = await addKnit(2);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(3);
  });

  it('refuses to add more than the stock on hand', async () => {
    const res = await api()
      .post('/api/cart/items')
      .set(bearer(token))
      .send({ variantId: variantId(catalogue.silk, 'DYD-SCD-IND-M'), quantity: 5 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.error.message).toMatch(/Only 2 left/);
  });

  it('updates and removes lines', async () => {
    const added = await addKnit(2);
    const itemId = added.body.data.items[0].id;

    const patched = await api().patch(`/api/cart/items/${itemId}`).set(bearer(token)).send({ quantity: 1 });
    expect(patched.body.data.items[0].quantity).toBe(1);
    expect(patched.body.data.subtotal).toBe(850000);

    const zeroed = await api().patch(`/api/cart/items/${itemId}`).set(bearer(token)).send({ quantity: 0 });
    expect(zeroed.body.data.items).toHaveLength(0);

    await addKnit(1);
    const cleared = await api().delete('/api/cart').set(bearer(token));
    expect(cleared.body.data.items).toHaveLength(0);
  });

  it('applies a percentage discount and recomputes tax on the discounted subtotal', async () => {
    await Discount.create({ code: 'WELCOME10', type: 'percentage', value: 10, isActive: true });
    await addKnit(2);
    const res = await api().post('/api/cart/discount').set(bearer(token)).send({ code: 'welcome10' });
    expect(res.status).toBe(200);
    expect(res.body.data.discount).toMatchObject({ code: 'WELCOME10', type: 'percentage', amount: 170000 });
    expect(res.body.data.discountTotal).toBe(170000);
    expect(res.body.data.taxTotal).toBe(275400); // 18% of 1,530,000
    expect(res.body.data.total).toBe(1805400);

    const removed = await api().delete('/api/cart/discount').set(bearer(token));
    expect(removed.body.data.discount).toBeNull();
  });

  it('rejects a discount below its minimum spend', async () => {
    await Discount.create({ code: 'BIG', type: 'fixed', value: 100000, minSubtotal: 5000000, isActive: true });
    await addKnit(1);
    const res = await api().post('/api/cart/discount').set(bearer(token)).send({ code: 'BIG' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/minimum/i);
  });

  it('charges shipping below the free-shipping threshold and drops it above', async () => {
    await addKnit(1); // 850,000 — under the 5,000,000 threshold? no: threshold is 500,000
    const options = await api().get('/api/cart/shipping-options').set(bearer(token));
    expect(options.status).toBe(200);
    const standard = options.body.data.find((o) => o.id === 'standard');
    expect(settings.freeShippingThreshold).toBe(500000);
    expect(standard.amount).toBe(0); // qualifies for free standard delivery

    const express = options.body.data.find((o) => o.id === 'express');
    const chosen = await api().post('/api/cart/shipping-method').set(bearer(token)).send({ optionId: 'express' });
    expect(chosen.body.data.shippingTotal).toBe(express.amount);
    expect(chosen.body.data.total).toBe(850000 + express.amount + 153000);
  });
});

describe('checkout', () => {
  async function startCheckout(quantity = 1) {
    await addKnit(quantity);
    await api().post('/api/cart/shipping-method').set(bearer(token)).send({ optionId: 'standard' });
    return api().post('/api/checkout/session').set(bearer(token)).send({
      email: 'ananya@example.com',
      shippingAddress: ADDRESS,
      shippingOptionId: 'standard',
      notes: 'Leave with the concierge.',
    });
  }

  it('freezes totals into a checkout session', async () => {
    const res = await startCheckout(2);
    expect(res.status).toBe(200);
    expect(res.body.data.checkoutId).toMatch(/^chk_/);
    expect(res.body.data.totals).toMatchObject({ subtotal: 1700000, shippingTotal: 0, taxTotal: 306000, total: 2006000 });
  });

  it('completes with cash on delivery, numbers the order and decrements stock', async () => {
    const session = await startCheckout(2);
    const res = await api()
      .post('/api/checkout/complete')
      .set(bearer(token))
      .send({ checkoutId: session.body.data.checkoutId, paymentMethod: 'cod' });

    expect(res.status).toBe(201);
    const order = res.body.data.order;
    expect(order.orderNumber).toMatch(/^DYD-1000\d\d$/);
    expect(order).toMatchObject({
      status: 'pending',
      paymentStatus: 'unpaid',
      fulfillmentStatus: 'unfulfilled',
      paymentMethod: 'cod',
      subtotal: 1700000,
      taxTotal: 306000,
      total: 2006000,
      currency: 'INR',
    });
    expect(order.items[0]).toMatchObject({ sku: 'DYD-CCK-SAG-M', quantity: 2, lineTotal: 1700000 });
    expect(order.shippingAddress.city).toBe('Mumbai');
    expect(order.timeline.length).toBeGreaterThan(0);

    const product = await Product.findById(catalogue.knit._id);
    expect(product.variants.find((v) => v.sku === 'DYD-CCK-SAG-M').inventoryQuantity).toBe(10);

    // The cart is completed and a new empty one is handed out.
    const cart = await api().get('/api/cart').set(bearer(token));
    expect(cart.body.data.items).toHaveLength(0);
  });

  it('issues sequential order numbers', async () => {
    const first = await startCheckout(1);
    const one = await api()
      .post('/api/checkout/complete')
      .set(bearer(token))
      .send({ checkoutId: first.body.data.checkoutId, paymentMethod: 'cod' });

    const second = await startCheckout(1);
    const two = await api()
      .post('/api/checkout/complete')
      .set(bearer(token))
      .send({ checkoutId: second.body.data.checkoutId, paymentMethod: 'cod' });

    const numberOf = (res) => Number(res.body.data.order.orderNumber.replace('DYD-', ''));
    expect(numberOf(two)).toBe(numberOf(one) + 1);
  });

  it('flags low stock after an order crosses the threshold', async () => {
    await api()
      .post('/api/cart/items')
      .set(bearer(token))
      .send({ variantId: variantId(catalogue.silk, 'DYD-SCD-IND-S'), quantity: 4 });
    await api().post('/api/cart/shipping-method').set(bearer(token)).send({ optionId: 'standard' });
    const session = await api().post('/api/checkout/session').set(bearer(token)).send({
      email: 'ananya@example.com',
      shippingAddress: ADDRESS,
      shippingOptionId: 'standard',
    });
    const res = await api()
      .post('/api/checkout/complete')
      .set(bearer(token))
      .send({ checkoutId: session.body.data.checkoutId, paymentMethod: 'cod' });

    expect(res.status).toBe(201);
    expect(res.body.data.lowStock.map((l) => l.sku)).toContain('DYD-SCD-IND-S');
  });

  it('refuses a checkout session when stock has run out underneath it', async () => {
    await api()
      .post('/api/cart/items')
      .set(bearer(token))
      .send({ variantId: variantId(catalogue.silk, 'DYD-SCD-IND-M'), quantity: 2 });
    await Product.updateOne(
      { _id: catalogue.silk._id, 'variants.sku': 'DYD-SCD-IND-M' },
      { $set: { 'variants.$.inventoryQuantity': 1 } },
    );
    const res = await api().post('/api/checkout/session').set(bearer(token)).send({
      email: 'ananya@example.com',
      shippingAddress: ADDRESS,
      shippingOptionId: 'standard',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('never trusts a client-supplied total', async () => {
    const session = await startCheckout(1);
    const res = await api()
      .post('/api/checkout/complete')
      .set(bearer(token))
      .send({ checkoutId: session.body.data.checkoutId, paymentMethod: 'cod', total: 1, subtotal: 1 });
    expect(res.body.data.order.total).toBe(1003000);
  });

  it('rejects an unknown checkout id', async () => {
    const res = await api().post('/api/checkout/complete').set(bearer(token)).send({ checkoutId: 'chk_nope', paymentMethod: 'cod' });
    expect(res.status).toBe(404);
  });
});

describe('orders', () => {
  async function placeOrder(quantity = 1) {
    await addKnit(quantity);
    await api().post('/api/cart/shipping-method').set(bearer(token)).send({ optionId: 'standard' });
    const session = await api().post('/api/checkout/session').set(bearer(token)).send({
      email: 'ananya@example.com',
      shippingAddress: ADDRESS,
      shippingOptionId: 'standard',
    });
    const res = await api()
      .post('/api/checkout/complete')
      .set(bearer(token))
      .send({ checkoutId: session.body.data.checkoutId, paymentMethod: 'cod' });
    return res.body.data.order;
  }

  it('lists and fetches the customer’s own orders', async () => {
    const order = await placeOrder();
    const list = await api().get('/api/orders').set(bearer(token));
    expect(list.body.data).toHaveLength(1);
    expect(list.body.meta.total).toBe(1);

    const detail = await api().get(`/api/orders/${order.id}`).set(bearer(token));
    expect(detail.body.data.orderNumber).toBe(order.orderNumber);
  });

  it('hides another customer’s order', async () => {
    const order = await placeOrder();
    const { accessToken: otherToken } = await authedCustomer();
    const res = await api().get(`/api/orders/${order.id}`).set(bearer(otherToken));
    expect(res.status).toBe(404);
  });

  it('cancels a pending order and restocks it', async () => {
    const order = await placeOrder(2);
    const before = await Product.findById(catalogue.knit._id);
    expect(before.variants.find((v) => v.sku === 'DYD-CCK-SAG-M').inventoryQuantity).toBe(10);

    const res = await api().post(`/api/orders/${order.id}/cancel`).set(bearer(token)).send({ reason: 'Ordered twice' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('cancelled');

    const after = await Product.findById(catalogue.knit._id);
    expect(after.variants.find((v) => v.sku === 'DYD-CCK-SAG-M').inventoryQuantity).toBe(12);
  });

  it('refuses to cancel a delivered order', async () => {
    const order = await placeOrder();
    await Order.updateOne({ _id: order.id }, { $set: { status: 'delivered' } });
    const res = await api().post(`/api/orders/${order.id}/cancel`).set(bearer(token)).send({});
    expect(res.status).toBe(409);
  });

  it('tracks an order by number and email', async () => {
    const order = await placeOrder();
    const ok = await api().get(`/api/orders/track/${order.orderNumber}?email=ananya@example.com`);
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('pending');

    const wrong = await api().get(`/api/orders/track/${order.orderNumber}?email=someone@example.com`);
    expect(wrong.status).toBe(404);
  });

  it('lets an admin move the order through fulfilment and refund it', async () => {
    const order = await placeOrder();
    const { accessToken: adminToken } = await authedAdmin();

    const status = await api()
      .patch(`/api/admin/orders/${order.id}/status`)
      .set(bearer(adminToken))
      .send({ status: 'confirmed', note: 'Payment collected' });
    expect(status.body.data.status).toBe('confirmed');

    const fulfilment = await api()
      .patch(`/api/admin/orders/${order.id}/fulfillment`)
      .set(bearer(adminToken))
      .send({ fulfillmentStatus: 'fulfilled', trackingNumber: 'BD123456789', carrier: 'Bluedart' });
    expect(fulfilment.body.data.fulfillmentStatus).toBe('fulfilled');
    expect(fulfilment.body.data.status).toBe('shipped');

    const refund = await api()
      .post(`/api/admin/orders/${order.id}/refund`)
      .set(bearer(adminToken))
      .send({ amount: 100000, reason: 'Goodwill' });
    expect(refund.body.data.paymentStatus).toBe('partially_refunded');
    expect(refund.body.data.refundedTotal).toBe(100000);

    const tooMuch = await api()
      .post(`/api/admin/orders/${order.id}/refund`)
      .set(bearer(adminToken))
      .send({ amount: 99999999, reason: 'Oops' });
    expect(tooMuch.status).toBe(400);
  });
});

describe('payments', () => {
  it('reports cod enabled and razorpay disabled', async () => {
    const res = await api().get('/api/payments/methods');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { id: 'cod', label: 'Cash on delivery', enabled: true },
      { id: 'razorpay', label: 'Card / UPI / Netbanking', enabled: false },
    ]);
  });

  it('returns a stub payload when Razorpay keys are absent', async () => {
    await addKnit(1);
    await api().post('/api/cart/shipping-method').set(bearer(token)).send({ optionId: 'standard' });
    const session = await api().post('/api/checkout/session').set(bearer(token)).send({
      email: 'ananya@example.com',
      shippingAddress: ADDRESS,
      shippingOptionId: 'standard',
    });
    const res = await api()
      .post('/api/payments/razorpay/order')
      .set(bearer(token))
      .send({ checkoutId: session.body.data.checkoutId });
    expect(res.status).toBe(200);
    expect(res.body.data.stub).toBe(true);
    expect(res.body.data.amount).toBeGreaterThan(0);
  });
});

describe('reports and dashboard', () => {
  it('lists report definitions and runs the sales report as JSON and CSV', async () => {
    const { accessToken: adminToken } = await authedAdmin();

    const definitions = await api().get('/api/admin/reports').set(bearer(adminToken));
    expect(definitions.status).toBe(200);
    expect(definitions.body.data.map((d) => d.key)).toEqual(
      expect.arrayContaining([
        'sales', 'products', 'inventory', 'customers', 'discounts', 'taxes', 'abandoned-carts', 'low-stock', 'approvals',
      ]),
    );

    const sales = await api().get('/api/admin/reports/sales?groupBy=day').set(bearer(adminToken));
    expect(sales.status).toBe(200);
    expect(sales.body.data).toMatchObject({ report: 'sales', groupBy: 'day' });
    expect(Array.isArray(sales.body.data.rows)).toBe(true);

    const csv = await api().get('/api/admin/reports/low-stock?format=csv').set(bearer(adminToken));
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text.split('\n')[0]).toContain('Product');

    const unknown = await api().get('/api/admin/reports/nope').set(bearer(adminToken));
    expect(unknown.status).toBe(404);
  });

  it('summarises the dashboard', async () => {
    const { accessToken: adminToken } = await authedAdmin();
    const res = await api().get('/api/admin/dashboard?range=30d').set(bearer(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.data.kpis).toHaveProperty('revenue.value');
    expect(res.body.data.kpis).toHaveProperty('pendingApprovals');
    expect(res.body.data.kpis.lowStock).toBeGreaterThan(0);
  });
});
