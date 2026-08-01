import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startDb, stopDb, resetDb, api, bearer, seedCatalogue, authedAdmin } from './helpers.js';
import Setting from '../src/models/Setting.js';
import Product from '../src/models/Product.js';
import Category from '../src/models/Category.js';
import ImportJob from '../src/models/ImportJob.js';

let adminToken;
let catalogue;

const PRODUCT_HEADER =
  'handle,title,subtitle,description,category,collections,status,tags,material,care_instructions,fit_notes,option1_name,option1_value,option2_name,option2_value,sku,price,compare_at_price,inventory_quantity,low_stock_threshold,weight_grams,barcode,image_urls,seo_title,seo_description';

const productCsv = () =>
  [
    PRODUCT_HEADER,
    // A new product with three variants spread over repeated handle rows.
    'linen-wrap-dress,Linen Wrap Dress,Washed European linen,A true wrap in washed linen.,dresses,the-atelier-edit,published,resort|linen,100% linen,Machine wash cold.,True wrap.,Size,XS,Colour,Sage,DYD-LWD-SAG-XS,11500.00,13500.00,6,3,340,,https://images.unsplash.com/photo-1,Linen Wrap Dress — Dayedes,Washed linen wrap dress.',
    'linen-wrap-dress,,,,,,,,,,,Size,S,Colour,Sage,DYD-LWD-SAG-S,11500.00,13500.00,4,3,340,,,,',
    'linen-wrap-dress,,,,,,,,,,,Size,M,Colour,Sage,DYD-LWD-SAG-M,11500.00,13500.00,2,3,340,,,,',
    // An update to a product that already exists.
    'cashmere-crew-knit,Cashmere Crew Knit,Two-ply cashmere,Updated copy.,knitwear,,published,knitwear,100% cashmere,Hand wash.,Easy fit.,Size,M,Colour,Sage,DYD-CCK-SAG-M,9500.00,,20,3,400,,,,',
    // Bad rows: no price, and a duplicate SKU.
    'broken-piece,Broken Piece,,,,,,,,,,Size,S,Colour,Ink,DYD-BRK-INK-S,,,,,,,,,',
    'linen-wrap-dress,,,,,,,,,,,Size,L,Colour,Sage,DYD-LWD-SAG-XS,11500.00,,3,3,340,,,,',
  ].join('\n');

const inventoryCsv = (rows) => ['sku,inventory_quantity,low_stock_threshold,allow_backorder', ...rows].join('\n');

const upload = (csv, type) =>
  api()
    .post('/api/admin/import/preview')
    .set(bearer(adminToken))
    .field('type', type)
    .attach('file', Buffer.from(csv, 'utf8'), { filename: `${type}.csv`, contentType: 'text/csv' });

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
  ({ accessToken: adminToken } = await authedAdmin());
});

describe('CSV templates', () => {
  it('serves a products template with the contract columns', async () => {
    const res = await api().get('/api/admin/import/template?type=products').set(bearer(adminToken));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text.split('\n')[0].trim()).toBe(PRODUCT_HEADER);
  });

  it('serves an inventory template', async () => {
    const res = await api().get('/api/admin/import/template?type=inventory').set(bearer(adminToken));
    expect(res.text.split('\n')[0].trim()).toBe('sku,inventory_quantity,low_stock_threshold,allow_backorder');
  });
});

describe('product import — preview', () => {
  it('validates row by row and writes nothing', async () => {
    const before = await Product.countDocuments();
    const res = await upload(productCsv(), 'products');

    expect(res.status).toBe(200);
    const { data } = res.body;
    expect(data.importId).toBeTruthy();
    expect(data.type).toBe('products');
    expect(data.totalRows).toBe(6);
    expect(data.columns).toContain('handle');

    // linen-wrap-dress is new, cashmere-crew-knit already exists, broken-piece is skipped.
    expect(data.summary.create).toBe(1);
    expect(data.summary.update).toBe(1);
    expect(data.summary.skip).toBe(1);
    expect(data.summary.error).toBe(2);

    const fields = data.errors.map((e) => e.field);
    expect(fields).toContain('price');
    expect(fields).toContain('sku');
    expect(data.errors.find((e) => e.field === 'sku').message).toMatch(/duplicate/i);

    expect(await Product.countDocuments()).toBe(before);
    const job = await ImportJob.findById(data.importId);
    expect(job.status).toBe('preview');
    expect(job.rows.length).toBe(2);
  });

  it('rejects an empty file', async () => {
    const res = await upload('handle,title\n', 'products');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires a file', async () => {
    const res = await api().post('/api/admin/import/preview').set(bearer(adminToken)).field('type', 'products');
    expect(res.status).toBe(400);
  });
});

describe('product import — commit', () => {
  it('creates multi-variant products and updates existing ones', async () => {
    const preview = await upload(productCsv(), 'products');
    const res = await api()
      .post('/api/admin/import/commit')
      .set(bearer(adminToken))
      .send({ importId: preview.body.data.importId });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ created: 1, updated: 1, failed: 0 });

    const created = await Product.findOne({ handle: 'linen-wrap-dress' });
    expect(created).toBeTruthy();
    expect(created.title).toBe('Linen Wrap Dress');
    expect(created.status).toBe('published');
    expect(created.variants).toHaveLength(3);
    // Rupees in the file become integer paise in the database.
    expect(created.variants[0].price).toBe(1150000);
    expect(created.variants[0].compareAtPrice).toBe(1350000);
    expect(created.priceMin).toBe(1150000);
    // `options` is a Mongoose DocumentArray: each entry carries an _id and a
    // subdocument prototype, so it must be flattened before a structural compare.
    const options = created.options.map((option) => ({ name: option.name, values: [...option.values] }));
    expect(options).toEqual(
      expect.arrayContaining([
        { name: 'Size', values: ['XS', 'S', 'M'] },
        { name: 'Colour', values: ['Sage'] },
      ]),
    );
    expect(created.tags).toEqual(['resort', 'linen']);
    expect(String(created.category)).toBe(String(catalogue.dresses._id));
    expect(created.images[0].url).toBe('https://images.unsplash.com/photo-1');

    const updated = await Product.findOne({ handle: 'cashmere-crew-knit' });
    expect(updated.subtitle).toBe('Two-ply cashmere');
    expect(updated.variants.find((v) => v.sku === 'DYD-CCK-SAG-M').price).toBe(950000);
    expect(updated.variants.find((v) => v.sku === 'DYD-CCK-SAG-M').inventoryQuantity).toBe(20);
    // The variant not present in the file is left untouched.
    expect(updated.variants).toHaveLength(2);

    const job = await ImportJob.findById(preview.body.data.importId);
    expect(job.status).toBe('committed');
  });

  it('creates categories and collections that the file references but the store lacks', async () => {
    const csv = [
      PRODUCT_HEADER,
      'silk-scarf,Silk Scarf,,A hand-rolled square.,accessories,gifting,published,,,,,Size,One,Colour,Ivory,DYD-SSC-IVO-ONE,4500.00,,10,2,80,,,,',
    ].join('\n');
    const preview = await upload(csv, 'products');
    expect(preview.body.data.errors.some((e) => /Unknown category/.test(e.message))).toBe(true);

    await api().post('/api/admin/import/commit').set(bearer(adminToken)).send({ importId: preview.body.data.importId });
    const category = await Category.findOne({ slug: 'accessories' });
    expect(category?.name).toBe('Accessories');
    const product = await Product.findOne({ handle: 'silk-scarf' });
    expect(String(product.category)).toBe(String(category._id));
  });

  it('refuses to apply the same import twice', async () => {
    const preview = await upload(productCsv(), 'products');
    await api().post('/api/admin/import/commit').set(bearer(adminToken)).send({ importId: preview.body.data.importId });
    const again = await api()
      .post('/api/admin/import/commit')
      .set(bearer(adminToken))
      .send({ importId: preview.body.data.importId });
    expect(again.status).toBe(409);
  });
});

describe('inventory import', () => {
  it('matches on SKU, reports unmatched rows and applies quantities', async () => {
    const csv = inventoryCsv([
      'DYD-CCK-SAG-M,40,6,false',
      'DYD-CCK-SAG-L,0,3,true',
      'DYD-NOT-A-SKU,10,2,false',
      'DYD-SCD-IND-S,-4,2,false',
    ]);
    const preview = await upload(csv, 'inventory');
    expect(preview.status).toBe(200);
    expect(preview.body.data.summary).toMatchObject({ update: 2, skip: 1, error: 1 });
    expect(preview.body.data.errors.find((e) => e.row === 4).message).toMatch(/No variant found/);

    const commit = await api()
      .post('/api/admin/import/commit')
      .set(bearer(adminToken))
      .send({ importId: preview.body.data.importId });
    expect(commit.body.data).toMatchObject({ updated: 2, failed: 0 });

    const knit = await Product.findById(catalogue.knit._id);
    expect(knit.variants.find((v) => v.sku === 'DYD-CCK-SAG-M').inventoryQuantity).toBe(40);
    expect(knit.variants.find((v) => v.sku === 'DYD-CCK-SAG-M').lowStockThreshold).toBe(6);
    expect(knit.variants.find((v) => v.sku === 'DYD-CCK-SAG-L').allowBackorder).toBe(true);
    expect(knit.totalInventory).toBe(40);
  });
});

describe('import history and export', () => {
  it('lists jobs', async () => {
    await upload(inventoryCsv(['DYD-CCK-SAG-M,5,2,false']), 'inventory');
    const res = await api().get('/api/admin/import/jobs').set(bearer(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ type: 'inventory', status: 'preview' });
    expect(res.body.meta.total).toBe(1);
  });

  it('exports products as CSV that mirrors the import template', async () => {
    const res = await api().get('/api/admin/export?type=products&format=csv').set(bearer(adminToken));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    const [header, firstRow] = res.text.trim().split('\n');
    expect(header.trim()).toBe(PRODUCT_HEADER);
    expect(firstRow).toContain('DYD-');

    const roundTrip = await upload(res.text, 'products');
    expect(roundTrip.status).toBe(200);
    expect(roundTrip.body.data.summary.update).toBeGreaterThan(0);
    expect(roundTrip.body.data.summary.error).toBe(0);
  });

  it('rejects an unknown export type', async () => {
    const res = await api().get('/api/admin/export?type=nope').set(bearer(adminToken));
    expect(res.status).toBe(400);
  });
});

describe('uploads without S3', () => {
  it('presigns to a local URL and records media', async () => {
    const res = await api()
      .post('/api/admin/uploads/presign')
      .set(bearer(adminToken))
      .send({ files: [{ filename: 'look-01.jpg', contentType: 'image/jpeg', size: 240000 }], folder: 'products' });

    expect(res.status).toBe(200);
    const [file] = res.body.data;
    expect(file.storage).toBe('local');
    expect(file.uploadUrl).toContain('/api/uploads/local/');
    expect(file.publicUrl).toContain('/static/');
    expect(file.key).toMatch(/^products\//);

    const library = await api().get('/api/admin/uploads/media').set(bearer(adminToken));
    expect(library.status).toBe(200);
  });

  it('refuses an unsupported file type', async () => {
    const res = await api()
      .post('/api/admin/uploads/presign')
      .set(bearer(adminToken))
      .send({ files: [{ filename: 'notes.pdf', contentType: 'application/pdf', size: 1000 }] });
    expect(res.status).toBe(400);
  });
});
