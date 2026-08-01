/**
 * Pure-logic tests: money, slugs, CSV, pricing rules, the report registry,
 * Razorpay signature verification and the error envelope. Nothing here needs
 * a database, so it runs anywhere, instantly.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { toPaise, toRupees, lineTotal, percentOf, sum, formatMoney } from '../src/utils/money.js';
import { toSlug, uniqueSlug, skuStem } from '../src/utils/slug.js';
import { parseCsv, csvColumns, toCsv, csvBool, csvInt, csvList } from '../src/utils/csv.js';
import { sanitizeMongo, escapeRegex } from '../src/utils/sanitize.js';
import { parsePagination, buildMeta } from '../src/utils/pagination.js';
import { rupeesToPaise, paiseToRupees, PRODUCT_COLUMNS, templateFor } from '../src/services/import.service.js';
import { shippingOptionsFor } from '../src/services/cart.service.js';
import { listReportDefinitions, parseRange, REPORT_DEFINITIONS } from '../src/services/report.service.js';
import { durationToMs } from '../src/services/auth.service.js';
import razorpay from '../src/services/razorpay.service.js';
import { publicUrlFor, buildKey, safeFilename, storageStatus } from '../src/services/s3.service.js';
import Product, { syncProductRollups } from '../src/models/Product.js';
import Discount from '../src/models/Discount.js';
import User from '../src/models/User.js';
import Order from '../src/models/Order.js';
import Setting from '../src/models/Setting.js';

describe('money is integer paise', () => {
  it('converts without float drift', () => {
    expect(toPaise(12499.99)).toBe(1249999);
    expect(toPaise(0.1)).toBe(10);
    expect(toRupees(1249999)).toBe(12499.99);
  });

  it('multiplies and sums as integers', () => {
    expect(lineTotal(1249900, 3)).toBe(3749700);
    expect(lineTotal(1249900, 0)).toBe(0);
    expect(sum([100, 250, 3])).toBe(353);
  });

  it('takes percentages to the nearest paise', () => {
    expect(percentOf(2499800, 18)).toBe(449964);
    expect(percentOf(1700000, 10)).toBe(170000);
    expect(percentOf(333, 18)).toBe(60);
  });

  it('formats for humans', () => {
    expect(formatMoney(1249900)).toContain('12,499');
  });
});

describe('slugs and SKUs', () => {
  it('slugifies titles', () => {
    expect(toSlug('Silk Column Dress')).toBe('silk-column-dress');
    expect(toSlug('  Wide-Leg Wool Trouser!  ')).toBe('wide-leg-wool-trouser');
    expect(toSlug('Résort ’26')).toBe('resort-26');
  });

  it('de-duplicates', async () => {
    const taken = new Set(['silk-column-dress', 'silk-column-dress-2']);
    await expect(uniqueSlug('Silk Column Dress', async (c) => taken.has(c))).resolves.toBe('silk-column-dress-3');
  });

  it('derives a SKU stem', () => {
    expect(skuStem('Silk Column Dress')).toBe('SCD');
    expect(skuStem('Trench')).toBe('TX');
  });
});

describe('CSV helpers', () => {
  const csv = 'Handle,Title,Price\nsilk-column-dress,Silk Column Dress,12499.00\n';

  it('normalises headers and parses rows', () => {
    expect(csvColumns(csv)).toEqual(['handle', 'title', 'price']);
    expect(parseCsv(csv)).toEqual([{ handle: 'silk-column-dress', title: 'Silk Column Dress', price: '12499.00' }]);
  });

  it('coerces cells', () => {
    expect(csvBool('TRUE')).toBe(true);
    expect(csvBool('')).toBe(false);
    expect(csvInt('12', 0)).toBe(12);
    expect(csvInt('', 7)).toBe(7);
    expect(csvList('a|b, c')).toEqual(['a', 'b', 'c']);
  });

  it('writes CSV with labelled headers', () => {
    const out = toCsv([{ a: 1, b: ['x', 'y'] }], [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }]);
    expect(out.split('\n')[0]).toBe('A,B');
    expect(out.split('\n')[1]).toBe('1,x|y');
  });

  it('round-trips rupees and paise', () => {
    expect(rupeesToPaise('12,499.00')).toBe(1249900);
    expect(rupeesToPaise('4500')).toBe(450000);
    expect(rupeesToPaise('')).toBeNull();
    expect(paiseToRupees(1249900)).toBe('12499.00');
  });

  it('ships a template with exactly the contract columns', () => {
    expect(templateFor('products').split('\n')[0].trim()).toBe(PRODUCT_COLUMNS.join(','));
  });
});

describe('input hardening', () => {
  it('strips Mongo operators and dotted keys', () => {
    expect(sanitizeMongo({ email: { $gt: '' }, 'a.b': 1, ok: 'yes' })).toEqual({ email: {}, ok: 'yes' });
    expect(sanitizeMongo([{ $where: 'x' }])).toEqual([{}]);
  });

  it('escapes regex metacharacters', () => {
    expect(escapeRegex('a+b(c)')).toBe('a\\+b\\(c\\)');
  });
});

describe('pagination', () => {
  it('clamps page and limit', () => {
    expect(parsePagination({ page: '3', limit: '10' })).toEqual({ page: 3, limit: 10, skip: 20 });
    expect(parsePagination({ page: '-1', limit: '9999' }).limit).toBe(100);
    expect(buildMeta({ page: 1, limit: 20, total: 57 })).toEqual({ page: 1, limit: 20, total: 57, pages: 3 });
  });
});

describe('shipping rules', () => {
  const settings = { freeShippingThreshold: 500000 };

  it('makes standard delivery free above the threshold', () => {
    const options = shippingOptionsFor(600000, settings);
    expect(options.find((o) => o.id === 'standard')).toMatchObject({ amount: 0, isFree: true });
    expect(options.find((o) => o.id === 'express').amount).toBeGreaterThan(0);
  });

  it('charges standard delivery below the threshold', () => {
    const options = shippingOptionsFor(400000, settings);
    expect(options.find((o) => o.id === 'standard')).toMatchObject({ amount: 15000, isFree: false });
  });
});

describe('report registry', () => {
  it('exposes all nine reports with columns', () => {
    const definitions = listReportDefinitions();
    expect(definitions.map((d) => d.key)).toEqual([
      'sales', 'products', 'inventory', 'customers', 'discounts', 'taxes', 'abandoned-carts', 'low-stock', 'approvals',
    ]);
    for (const definition of definitions) {
      expect(definition.label).toBeTruthy();
      expect(definition.description).toBeTruthy();
      expect(definition.columns.length).toBeGreaterThan(0);
      definition.columns.forEach((column) => {
        expect(column).toHaveProperty('key');
        expect(column).toHaveProperty('label');
        expect(['money', 'number', 'text', 'date', 'percent']).toContain(column.type);
      });
      expect(typeof REPORT_DEFINITIONS[definition.key].builder).toBe('function');
    }
  });

  it('defaults the range to the last 30 days by day', () => {
    const range = parseRange({});
    expect(range.groupBy).toBe('day');
    expect(range.to.getTime() - range.from.getTime()).toBeGreaterThan(28 * 24 * 3600 * 1000);
    expect(parseRange({ groupBy: 'month' }).groupBy).toBe('month');
    expect(parseRange({ groupBy: 'nonsense' }).groupBy).toBe('day');
  });
});

describe('token lifetimes', () => {
  it('parses duration strings', () => {
    expect(durationToMs('15m')).toBe(900000);
    expect(durationToMs('30d')).toBe(2592000000);
    expect(durationToMs(undefined, 42)).toBe(42);
  });
});

describe('storage falls back to local disk', () => {
  it('reports disabled and builds /static URLs', () => {
    expect(storageStatus()).toBe('disabled');
    expect(publicUrlFor('products/2026/06/a.jpg')).toContain('/static/products/2026/06/a.jpg');
  });

  it('builds safe, unique keys', () => {
    const key = buildKey('Look 01 — FINAL.JPG', 'products');
    expect(key).toMatch(/^products\/\d{4}\/\d{2}\/look-01-final-[\w-]{8}\.jpg$/);
    expect(safeFilename('../../etc/passwd')).not.toContain('/');
  });
});

describe('razorpay', () => {
  it('is disabled and returns a stub without keys', async () => {
    expect(razorpay.isRazorpayEnabled()).toBe(false);
    const order = await razorpay.createOrder({ amount: 100000 });
    expect(order).toMatchObject({ stub: true, enabled: false });
    expect(razorpay.verifySignature({})).toMatchObject({ verified: false, stub: true });
    expect(razorpay.paymentMethods()).toEqual([
      { id: 'cod', label: 'Cash on delivery', enabled: true },
      { id: 'razorpay', label: 'Card / UPI / Netbanking', enabled: false },
    ]);
  });

  it('verifies a real HMAC-SHA256 signature once keys exist', async () => {
    vi.resetModules();
    process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_hook_secret';

    const service = await import('../src/services/razorpay.service.js');
    expect(service.isRazorpayEnabled()).toBe(true);

    const payload = { razorpay_order_id: 'order_ABC', razorpay_payment_id: 'pay_XYZ' };
    const signature = crypto
      .createHmac('sha256', 'rzp_test_secret')
      .update(`${payload.razorpay_order_id}|${payload.razorpay_payment_id}`)
      .digest('hex');

    expect(service.verifySignature({ ...payload, razorpay_signature: signature })).toEqual({ verified: true, stub: false });
    expect(service.verifySignature({ ...payload, razorpay_signature: 'deadbeef' })).toEqual({ verified: false, stub: false });

    const body = Buffer.from(JSON.stringify({ event: 'payment.captured' }));
    const hookSignature = crypto.createHmac('sha256', 'rzp_hook_secret').update(body).digest('hex');
    expect(service.verifyWebhookSignature(body, hookSignature)).toEqual({ verified: true, stub: false });
    expect(service.verifyWebhookSignature(body, 'nope')).toEqual({ verified: false, stub: false });

    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    vi.resetModules();
  });
});

describe('model schemas compile and validate offline', () => {
  it('builds a product and derives its rollups from the variants', () => {
    const product = new Product({
      title: 'Silk Column Dress',
      slug: 'silk-column-dress',
      handle: 'silk-column-dress',
      status: 'published',
      images: [
        { url: 'https://example.com/b.jpg', position: 1 },
        { url: 'https://example.com/a.jpg', position: 0 },
      ],
      variants: [
        { sku: 'A-S', options: { Size: 'S', Colour: 'Indigo' }, price: 1850000, compareAtPrice: 2100000, inventoryQuantity: 5 },
        { sku: 'A-M', options: { Size: 'M', Colour: 'Indigo' }, price: 1850000, inventoryQuantity: 2 },
        { sku: 'B-S', options: { Size: 'S', Colour: 'Ivory' }, price: 1950000, inventoryQuantity: 0 },
      ],
    });
    expect(product.validateSync()).toBeUndefined();

    syncProductRollups(product);
    expect(product.priceMin).toBe(1850000);
    expect(product.priceMax).toBe(1950000);
    expect(product.compareAtPrice).toBe(2100000);
    expect(product.totalInventory).toBe(7);
    expect(product.options.map((o) => ({ name: o.name, values: [...o.values] }))).toEqual([
      { name: 'Size', values: ['S', 'M'] },
      { name: 'Colour', values: ['Indigo', 'Ivory'] },
    ]);
    // Images are normalised: sorted, positioned, exactly one primary.
    expect(product.images.map((i) => i.url)).toEqual(['https://example.com/a.jpg', 'https://example.com/b.jpg']);
    expect(product.images.filter((i) => i.isPrimary)).toHaveLength(1);
    expect(product.images[0].isPrimary).toBe(true);
  });

  it('rejects a product without a title', () => {
    const invalid = new Product({ slug: 'x', handle: 'x', variants: [] });
    expect(invalid.validateSync()?.errors?.title).toBeTruthy();
  });

  it('keeps discount.appliesTo unambiguous', () => {
    const discount = new Discount({ code: 'welcome10', type: 'percentage', value: 10 });
    expect(discount.validateSync()).toBeUndefined();
    expect(discount.code).toBe('WELCOME10');
    expect(discount.appliesTo.type).toBe('all');

    const scoped = new Discount({ code: 'EDIT', type: 'fixed', value: 150000, appliesTo: { type: 'categories', ids: [] } });
    expect(scoped.validateSync()).toBeUndefined();
    expect(scoped.appliesTo.type).toBe('categories');
    expect(new Discount({ code: 'X', type: 'nonsense' }).validateSync()?.errors?.type).toBeTruthy();
  });

  it('defaults a new customer to pending with no permissions', () => {
    const user = new User({ firstName: 'Ananya', email: 'A@Example.COM', passwordHash: 'x' });
    expect(user.validateSync()).toBeUndefined();
    expect(user.email).toBe('a@example.com');
    expect(user.status).toBe('pending');
    expect(user.role).toBe('customer');
    expect(user.hasPermission('products.write')).toBe(false);
    user.role = 'admin';
    expect(user.hasPermission('products.write')).toBe(true);
    expect(user.toPublic().passwordHash).toBeUndefined();
  });

  it('enforces the order status vocabulary', () => {
    const order = new Order({
      orderNumber: 'DYD-100001',
      email: 'a@example.com',
      items: [{ title: 'Silk Column Dress', unitPrice: 1850000, quantity: 1, lineTotal: 1850000 }],
      subtotal: 1850000,
      total: 2183000,
    });
    expect(order.validateSync()).toBeUndefined();
    expect(order.status).toBe('pending');
    expect(order.paymentStatus).toBe('unpaid');
    expect(order.fulfillmentStatus).toBe('unfulfilled');
    order.status = 'teleported';
    expect(order.validateSync()?.errors?.status).toBeTruthy();
  });

  it('ships brand-shaped store settings by default', () => {
    const settings = new Setting({}).toPublic();
    expect(settings.storeName).toBe('Dayedes');
    expect(settings.currency).toBe('INR');
    expect(settings.taxRatePercent).toBe(18);
    expect(settings.freeShippingThreshold).toBe(500000);
    expect(settings.registrationApprovalRequired).toBe(true);
    expect(settings.copyrightText).toMatch(/Dayedes/);
    expect(settings.footerColumns).toHaveLength(4);
    expect(settings.footerColumns[0].links.length).toBeGreaterThan(0);
  });
});

describe('response envelope', () => {
  let app;
  beforeEach(() => {
    app = createApp();
  });

  it('wraps success as { success, data }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(Object.keys(res.body)).toEqual(['success', 'data']);
    expect(res.body.data.status).toBe('ok');
  });

  it('wraps unknown routes as NOT_FOUND', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, error: { code: 'NOT_FOUND', message: expect.any(String) } });
  });

  it('wraps zod failures as VALIDATION_ERROR with field details', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'email' }), expect.objectContaining({ field: 'password' })]),
    );
  });

  it('requires authentication on gated routes', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a disallowed CORS origin', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows a configured CORS origin with credentials', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});
