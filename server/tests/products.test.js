import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startDb, stopDb, resetDb, api, bearer, seedCatalogue, authedCustomer, authedAdmin } from './helpers.js';
import Setting from '../src/models/Setting.js';
import Product from '../src/models/Product.js';

let token;
let catalogue;

beforeAll(async () => {
  await startDb();
});
afterAll(async () => {
  await stopDb();
});
beforeEach(async () => {
  await resetDb();
  await Setting.getSingleton();
  catalogue = await seedCatalogue();
  ({ accessToken: token } = await authedCustomer());
});

describe('product listing', () => {
  it('returns only published products with pagination meta', async () => {
    const res = await api().get('/api/products').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.map((p) => p.slug)).not.toContain('unreleased-coat');
    expect(res.body.meta).toMatchObject({ page: 1, limit: 20, total: 2, pages: 1 });
  });

  it('shapes a product exactly as the contract describes', async () => {
    const res = await api().get('/api/products').set(bearer(token));
    const product = res.body.data.find((p) => p.slug === 'silk-column-dress');
    expect(product).toMatchObject({
      slug: 'silk-column-dress',
      title: 'Silk Column Dress',
      status: 'published',
      currency: 'INR',
    });
    expect(product.category).toMatchObject({ name: 'Dresses', slug: 'dresses' });
    expect(product.collections[0]).toMatchObject({ slug: 'the-atelier-edit' });
    expect(product.priceRange).toEqual({ min: 1850000, max: 1950000 });
    expect(product.thumbnail).toContain('https://');
    expect(product.variants).toHaveLength(3);
    expect(product.options).toEqual(
      expect.arrayContaining([
        { name: 'Size', values: expect.arrayContaining(['S', 'M']) },
        { name: 'Colour', values: expect.arrayContaining(['Indigo', 'Ivory']) },
      ]),
    );
  });

  it('returns facets for the filter rail', async () => {
    const res = await api().get('/api/products').set(bearer(token));
    const { facets } = res.body.meta;
    expect(facets.categories).toEqual(
      expect.arrayContaining([expect.objectContaining({ value: 'dresses', label: 'Dresses', count: 1 })]),
    );
    expect(facets.sizes.map((s) => s.value)).toEqual(expect.arrayContaining(['S', 'M', 'L']));
    expect(facets.colors.map((c) => c.value)).toEqual(expect.arrayContaining(['Indigo', 'Ivory', 'Sage']));
    expect(facets.priceRange).toEqual({ min: 850000, max: 1950000 });
  });

  it('filters by category, colour, size and price', async () => {
    const byCategory = await api().get('/api/products?category=dresses').set(bearer(token));
    expect(byCategory.body.data).toHaveLength(1);

    const byColour = await api().get('/api/products?color=Sage').set(bearer(token));
    expect(byColour.body.data.map((p) => p.slug)).toEqual(['cashmere-crew-knit']);

    const bySize = await api().get('/api/products?size=L').set(bearer(token));
    expect(bySize.body.data).toHaveLength(1);

    const byPrice = await api().get('/api/products?maxPrice=900000').set(bearer(token));
    expect(byPrice.body.data.map((p) => p.slug)).toEqual(['cashmere-crew-knit']);

    const byCollection = await api().get('/api/products?collection=the-atelier-edit').set(bearer(token));
    expect(byCollection.body.data).toHaveLength(2);
  });

  it('searches and sorts', async () => {
    const search = await api().get('/api/products?q=cashmere').set(bearer(token));
    expect(search.body.data).toHaveLength(1);

    const asc = await api().get('/api/products?sort=price_asc').set(bearer(token));
    expect(asc.body.data[0].slug).toBe('cashmere-crew-knit');

    const desc = await api().get('/api/products?sort=price_desc').set(bearer(token));
    expect(desc.body.data[0].slug).toBe('silk-column-dress');

    const byName = await api().get('/api/products?sort=name_asc').set(bearer(token));
    expect(byName.body.data[0].title).toBe('Cashmere Crew Knit');
  });

  it('paginates', async () => {
    const res = await api().get('/api/products?limit=1&page=2').set(bearer(token));
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta).toMatchObject({ page: 2, limit: 1, total: 2, pages: 2 });
  });
});

describe('product detail', () => {
  it('fetches by slug and includes related items', async () => {
    const res = await api().get('/api/products/silk-column-dress').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Silk Column Dress');
    expect(Array.isArray(res.body.data.related)).toBe(true);
    expect(res.body.data.variants[2]).toMatchObject({ sku: 'DYD-SCD-IVO-S', inStock: false });
  });

  it('fetches by id', async () => {
    const res = await api().get(`/api/products/${catalogue.silk._id}`).set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data.slug).toBe('silk-column-dress');
  });

  it('404s on an unknown slug and on a draft product', async () => {
    expect((await api().get('/api/products/nope').set(bearer(token))).status).toBe(404);
    expect((await api().get('/api/products/unreleased-coat').set(bearer(token))).status).toBe(404);
  });

  it('returns related products', async () => {
    const res = await api().get('/api/products/silk-column-dress/related').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.map((p) => p.slug)).not.toContain('silk-column-dress');
  });
});

describe('typeahead, categories and collections', () => {
  it('suggests products, categories and collections', async () => {
    const res = await api().get('/api/products/search/suggest?q=silk').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data.products[0]).toMatchObject({ slug: 'silk-column-dress' });
    expect(res.body.data.products[0].price).toBe(1850000);
  });

  it('returns a category tree with counts', async () => {
    const res = await api().get('/api/categories').set(bearer(token));
    expect(res.status).toBe(200);
    const dresses = res.body.data.find((c) => c.slug === 'dresses');
    expect(dresses).toMatchObject({ name: 'Dresses', productCount: 1 });
    expect(Array.isArray(dresses.children)).toBe(true);
  });

  it('returns collections and a collection detail page', async () => {
    const list = await api().get('/api/collections').set(bearer(token));
    expect(list.body.data[0]).toMatchObject({ slug: 'the-atelier-edit', productCount: 2 });

    const detail = await api().get('/api/collections/the-atelier-edit').set(bearer(token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.products).toHaveLength(2);
  });
});

describe('admin product management', () => {
  it('creates, updates, duplicates and deletes a product', async () => {
    const { accessToken: adminToken } = await authedAdmin();

    const created = await api()
      .post('/api/admin/products')
      .set(bearer(adminToken))
      .send({
        title: 'Wide-Leg Wool Trouser',
        category: String(catalogue.knitwear._id),
        status: 'published',
        variants: [
          { sku: 'DYD-WWT-CHA-S', options: { Size: 'S', Colour: 'Charcoal' }, price: 1450000, inventoryQuantity: 6 },
          { sku: 'DYD-WWT-CHA-M', options: { Size: 'M', Colour: 'Charcoal' }, price: 1450000, inventoryQuantity: 4 },
        ],
      });
    expect(created.status).toBe(201);
    expect(created.body.data.slug).toBe('wide-leg-wool-trouser');
    expect(created.body.data.priceRange.min).toBe(1450000);

    const id = created.body.data.id;

    const updated = await api().patch(`/api/admin/products/${id}`).set(bearer(adminToken)).send({ subtitle: 'High waist' });
    expect(updated.body.data.subtitle).toBe('High waist');

    const copy = await api().post(`/api/admin/products/${id}/duplicate`).set(bearer(adminToken));
    expect(copy.status).toBe(201);
    expect(copy.body.data.status).toBe('draft');
    expect(copy.body.data.slug).toBe('wide-leg-wool-trouser-copy');

    const bulk = await api()
      .post('/api/admin/products/bulk')
      .set(bearer(adminToken))
      .send({ action: 'unpublish', ids: [id] });
    expect(bulk.body.data.affected).toBe(1);
    expect((await Product.findById(id)).status).toBe('draft');

    const removed = await api().delete(`/api/admin/products/${id}`).set(bearer(adminToken));
    expect(removed.body.data.deleted).toBe(true);
  });

  it('validates that a product needs at least one variant', async () => {
    const { accessToken: adminToken } = await authedAdmin();
    const res = await api().post('/api/admin/products').set(bearer(adminToken)).send({ title: 'Naked', variants: [] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('lists drafts for admins and exposes low-stock inventory rows', async () => {
    const { accessToken: adminToken } = await authedAdmin();
    const all = await api().get('/api/admin/products').set(bearer(adminToken));
    expect(all.body.data).toHaveLength(3);

    const inventory = await api().get('/api/admin/inventory?lowStock=true').set(bearer(adminToken));
    expect(inventory.status).toBe(200);
    expect(inventory.body.data.map((r) => r.sku)).toEqual(expect.arrayContaining(['DYD-SCD-IVO-S', 'DYD-SCD-IND-M']));
    expect(inventory.body.data.find((r) => r.sku === 'DYD-SCD-IVO-S').status).toBe('out_of_stock');
  });
});
