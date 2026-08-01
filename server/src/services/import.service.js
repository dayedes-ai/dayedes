import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import ImportJob from '../models/ImportJob.js';
import ApiError from '../utils/apiError.js';
import { parseCsv, toCsv, csvBool, csvInt, csvList } from '../utils/csv.js';
import { toSlug, uniqueSlug, skuStem } from '../utils/slug.js';
import { syncProductRollups } from '../models/Product.js';
import { DEFAULT_LOW_STOCK_THRESHOLD } from '../config/constants.js';

/**
 * Money in CSV files is written the way merchants write it: rupees with an
 * optional decimal (12499 or 12499.00). It is converted to integer paise on
 * the way in and back to rupees on the way out, so import/export round-trips.
 */
export const rupeesToPaise = (value) => {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const cleaned = String(value).replace(/[^0-9.\-]/g, '');
  if (cleaned === '' || Number.isNaN(Number(cleaned))) return null;
  return Math.round(Number(cleaned) * 100);
};
export const paiseToRupees = (paise) => (paise === null || paise === undefined ? '' : (paise / 100).toFixed(2));

export const PRODUCT_COLUMNS = [
  'handle', 'title', 'subtitle', 'description', 'category', 'collections', 'status', 'tags',
  'material', 'care_instructions', 'fit_notes', 'option1_name', 'option1_value', 'option2_name',
  'option2_value', 'sku', 'price', 'compare_at_price', 'inventory_quantity', 'low_stock_threshold',
  'weight_grams', 'barcode', 'image_urls', 'seo_title', 'seo_description',
];

export const INVENTORY_COLUMNS = ['sku', 'inventory_quantity', 'low_stock_threshold', 'allow_backorder'];

export function templateFor(type) {
  if (type === 'inventory') {
    return toCsv(
      [
        { sku: 'DYD-SCD-IND-S', inventory_quantity: 12, low_stock_threshold: 3, allow_backorder: 'false' },
        { sku: 'DYD-SCD-IND-M', inventory_quantity: 8, low_stock_threshold: 3, allow_backorder: 'false' },
      ],
      INVENTORY_COLUMNS.map((key) => ({ key, label: key })),
    );
  }
  return toCsv(
    [
      {
        handle: 'silk-column-dress',
        title: 'Silk Column Dress',
        subtitle: 'Bias-cut mulberry silk',
        description: 'A fluid column in 22-momme mulberry silk, cut on the bias.',
        category: 'dresses',
        collections: 'the-atelier-edit|ss26',
        status: 'published',
        tags: 'ss26|silk',
        material: '100% mulberry silk',
        care_instructions: 'Dry clean only.',
        fit_notes: 'True to size. Model is 175cm wearing S.',
        option1_name: 'Size',
        option1_value: 'S',
        option2_name: 'Colour',
        option2_value: 'Indigo',
        sku: 'DYD-SCD-IND-S',
        price: '12499.00',
        compare_at_price: '14999.00',
        inventory_quantity: 12,
        low_stock_threshold: 3,
        weight_grams: 420,
        barcode: '',
        image_urls: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8|https://images.unsplash.com/photo-1572804013309-59a88b7e92f1',
        seo_title: 'Silk Column Dress — Dayedes',
        seo_description: 'Bias-cut mulberry silk column dress, made in India.',
      },
      {
        handle: 'silk-column-dress',
        title: '',
        option1_name: 'Size',
        option1_value: 'M',
        option2_name: 'Colour',
        option2_value: 'Indigo',
        sku: 'DYD-SCD-IND-M',
        price: '12499.00',
        compare_at_price: '14999.00',
        inventory_quantity: 8,
        low_stock_threshold: 3,
        weight_grams: 420,
      },
    ],
    PRODUCT_COLUMNS.map((key) => ({ key, label: key })),
  );
}

const ROW_OFFSET = 2; // header is row 1

/* -------------------------------------------------------------------------- */
/* Preview                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Strict dry run: parse, validate every row independently, and store the
 * normalised result on an ImportJob. Nothing is written to the catalogue.
 * A bad row never aborts the file — it is reported and the rest continues.
 */
export async function previewImport({ type, buffer, filename, user }) {
  let records;
  try {
    records = parseCsv(buffer);
  } catch (err) {
    throw ApiError.validation(`That file could not be parsed as CSV: ${err.message}`);
  }
  if (!records.length) throw ApiError.validation('That file has no data rows.');

  const columns = Object.keys(records[0] || {});
  const result = type === 'inventory' ? await previewInventory(records) : await previewProducts(records);

  const job = await ImportJob.create({
    type,
    filename: filename || 'upload.csv',
    status: 'preview',
    columns,
    mapping: result.mapping,
    rows: result.rows,
    errors: result.errors,
    summary: result.summary,
    totals: { rows: records.length },
    createdBy: user?._id || null,
  });

  return {
    importId: String(job._id),
    type,
    filename: job.filename,
    totalRows: records.length,
    columns,
    mapping: result.mapping,
    sample: result.sample,
    errors: result.errors,
    summary: result.summary,
    expiresAt: job.expiresAt,
  };
}

async function previewProducts(records) {
  const errors = [];
  const groups = new Map();

  records.forEach((raw, index) => {
    const rowNumber = index + ROW_OFFSET;
    const handle = toSlug(raw.handle || raw.title || '');
    if (!handle) {
      errors.push({ row: rowNumber, field: 'handle', message: 'A handle (or title) is required' });
      return;
    }
    if (!groups.has(handle)) groups.set(handle, { handle, rows: [], firstRow: rowNumber });
    groups.get(handle).rows.push({ raw, rowNumber });
  });

  const handles = [...groups.keys()];
  const existing = handles.length
    ? await Product.find({ $or: [{ handle: { $in: handles } }, { slug: { $in: handles } }] }).select('handle slug')
    : [];
  const existingHandles = new Set(existing.flatMap((p) => [p.handle, p.slug]));

  const categorySlugs = new Set();
  const collectionSlugs = new Set();
  for (const group of groups.values()) {
    for (const { raw } of group.rows) {
      if (raw.category) categorySlugs.add(toSlug(raw.category));
      csvList(raw.collections).forEach((c) => collectionSlugs.add(toSlug(c)));
    }
  }
  const [categories, collections] = await Promise.all([
    Category.find({ slug: { $in: [...categorySlugs] } }).select('slug name'),
    Collection.find({ slug: { $in: [...collectionSlugs] } }).select('slug name'),
  ]);
  const knownCategories = new Set(categories.map((c) => c.slug));
  const knownCollections = new Set(collections.map((c) => c.slug));

  const rows = [];
  const summary = { create: 0, update: 0, skip: 0, error: 0 };
  const seenSkus = new Set();

  for (const group of groups.values()) {
    const head = group.rows[0];
    const product = {
      handle: group.handle,
      title: String(head.raw.title || '').trim(),
      subtitle: head.raw.subtitle || '',
      description: head.raw.description || '',
      category: head.raw.category ? toSlug(head.raw.category) : '',
      collections: csvList(head.raw.collections).map(toSlug),
      status: ['draft', 'published', 'archived'].includes(String(head.raw.status || '').toLowerCase())
        ? String(head.raw.status).toLowerCase()
        : 'draft',
      tags: csvList(head.raw.tags),
      material: head.raw.material || '',
      careInstructions: head.raw.care_instructions || '',
      fitNotes: head.raw.fit_notes || '',
      images: csvList(head.raw.image_urls),
      seo: { title: head.raw.seo_title || '', description: head.raw.seo_description || '' },
      variants: [],
      exists: existingHandles.has(group.handle),
      firstRow: group.firstRow,
    };

    let groupHasError = false;

    if (!product.title && !product.exists) {
      errors.push({ row: group.firstRow, field: 'title', message: 'A title is required for a new product' });
      groupHasError = true;
    }
    if (product.category && !knownCategories.has(product.category)) {
      errors.push({ row: group.firstRow, field: 'category', message: `Unknown category "${product.category}" — it will be created` });
    }
    for (const slug of product.collections) {
      if (!knownCollections.has(slug)) {
        errors.push({ row: group.firstRow, field: 'collections', message: `Unknown collection "${slug}" — it will be created` });
      }
    }

    for (const { raw, rowNumber } of group.rows) {
      const price = rupeesToPaise(raw.price);
      const sku = String(raw.sku || '').trim();
      const rowErrors = [];

      if (price === null) rowErrors.push({ row: rowNumber, field: 'price', message: 'A numeric price is required' });
      else if (price < 0) rowErrors.push({ row: rowNumber, field: 'price', message: 'Price cannot be negative' });

      if (!sku) rowErrors.push({ row: rowNumber, field: 'sku', message: 'A SKU is required' });
      else if (seenSkus.has(sku)) rowErrors.push({ row: rowNumber, field: 'sku', message: `Duplicate SKU "${sku}" in this file` });

      const qty = csvInt(raw.inventory_quantity, 0);
      if (qty !== null && qty < 0) rowErrors.push({ row: rowNumber, field: 'inventory_quantity', message: 'Quantity cannot be negative' });

      if (rowErrors.length) {
        errors.push(...rowErrors);
        summary.error += 1;
        groupHasError = true;
        continue;
      }

      seenSkus.add(sku);
      const options = {};
      if (raw.option1_name && raw.option1_value) options[String(raw.option1_name).trim()] = String(raw.option1_value).trim();
      if (raw.option2_name && raw.option2_value) options[String(raw.option2_name).trim()] = String(raw.option2_value).trim();

      product.variants.push({
        row: rowNumber,
        sku,
        options,
        title: Object.values(options).join(' / ') || sku,
        price,
        compareAtPrice: rupeesToPaise(raw.compare_at_price),
        inventoryQuantity: qty ?? 0,
        lowStockThreshold: csvInt(raw.low_stock_threshold, DEFAULT_LOW_STOCK_THRESHOLD) ?? DEFAULT_LOW_STOCK_THRESHOLD,
        weightGrams: csvInt(raw.weight_grams, 0) ?? 0,
        barcode: String(raw.barcode || '').trim(),
      });
    }

    if (!product.variants.length) {
      summary.skip += 1;
      if (!groupHasError) {
        errors.push({ row: group.firstRow, field: 'sku', message: 'No valid variant rows for this handle — skipped' });
      }
      continue;
    }

    if (product.exists) summary.update += 1;
    else summary.create += 1;
    rows.push(product);
  }

  return {
    rows,
    errors,
    summary,
    mapping: Object.fromEntries(PRODUCT_COLUMNS.map((c) => [c, c])),
    sample: rows.slice(0, 5).map((p) => ({
      handle: p.handle,
      title: p.title,
      action: p.exists ? 'update' : 'create',
      variants: p.variants.length,
      price: p.variants[0]?.price ?? null,
      status: p.status,
    })),
  };
}

async function previewInventory(records) {
  const errors = [];
  const rows = [];
  const summary = { create: 0, update: 0, skip: 0, error: 0 };

  const skus = records.map((r) => String(r.sku || '').trim()).filter(Boolean);
  const products = skus.length ? await Product.find({ 'variants.sku': { $in: skus } }).select('title variants') : [];
  const bySku = new Map();
  for (const product of products) {
    for (const variant of product.variants) bySku.set(variant.sku, { productId: String(product._id), variantId: String(variant._id) });
  }

  records.forEach((raw, index) => {
    const rowNumber = index + ROW_OFFSET;
    const sku = String(raw.sku || '').trim();
    if (!sku) {
      errors.push({ row: rowNumber, field: 'sku', message: 'A SKU is required' });
      summary.error += 1;
      return;
    }
    const match = bySku.get(sku);
    if (!match) {
      errors.push({ row: rowNumber, field: 'sku', message: `No variant found with SKU "${sku}" — row skipped` });
      summary.skip += 1;
      return;
    }
    const qty = csvInt(raw.inventory_quantity, null);
    if (qty === null) {
      errors.push({ row: rowNumber, field: 'inventory_quantity', message: 'A numeric quantity is required' });
      summary.error += 1;
      return;
    }
    if (qty < 0) {
      errors.push({ row: rowNumber, field: 'inventory_quantity', message: 'Quantity cannot be negative' });
      summary.error += 1;
      return;
    }
    rows.push({
      row: rowNumber,
      sku,
      productId: match.productId,
      variantId: match.variantId,
      inventoryQuantity: qty,
      lowStockThreshold: csvInt(raw.low_stock_threshold, null),
      allowBackorder: raw.allow_backorder === undefined || raw.allow_backorder === '' ? null : csvBool(raw.allow_backorder),
    });
    summary.update += 1;
  });

  return {
    rows,
    errors,
    summary,
    mapping: Object.fromEntries(INVENTORY_COLUMNS.map((c) => [c, c])),
    sample: rows.slice(0, 5),
  };
}

/* -------------------------------------------------------------------------- */
/* Commit                                                                     */
/* -------------------------------------------------------------------------- */

export async function commitImport({ importId, user }) {
  const job = await ImportJob.findById(importId);
  if (!job) throw ApiError.notFound('That import could not be found — previews expire after an hour.');
  if (job.status === 'committed') throw new ApiError('CONFLICT', 'That import has already been applied.');

  const outcome = job.type === 'inventory' ? await commitInventory(job) : await commitProducts(job);

  job.status = 'committed';
  job.committedAt = new Date();
  job.totals = { ...outcome, rows: job.totals?.rows || job.rows.length };
  job.errors = [...(job.errors || []), ...outcome.errors];
  job.rows = [];
  if (user) job.createdBy = job.createdBy || user._id;
  await job.save();

  return { ...outcome, importId: String(job._id) };
}

async function commitProducts(job) {
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  const errors = [];

  const categoryCache = new Map();
  const collectionCache = new Map();

  for (const row of job.rows) {
    try {
      const categoryId = row.category ? await ensureCategory(row.category, categoryCache) : null;
      const collectionIds = [];
      for (const slug of row.collections || []) {
        // eslint-disable-next-line no-await-in-loop
        collectionIds.push(await ensureCollection(slug, collectionCache));
      }

      let product = await Product.findOne({ $or: [{ handle: row.handle }, { slug: row.handle }] });
      const isNew = !product;

      if (isNew) {
        const slug = await uniqueSlug(row.handle, async (candidate) => Boolean(await Product.exists({ slug: candidate })));
        product = new Product({ handle: row.handle, slug, title: row.title || row.handle });
      }

      if (row.title) product.title = row.title;
      if (row.subtitle) product.subtitle = row.subtitle;
      if (row.description) product.description = row.description;
      if (row.status) product.status = row.status;
      if (row.tags?.length) product.tags = row.tags;
      if (row.material) product.material = row.material;
      if (row.careInstructions) product.careInstructions = row.careInstructions;
      if (row.fitNotes) product.fitNotes = row.fitNotes;
      if (categoryId) product.category = categoryId;
      if (collectionIds.length) product.collections = collectionIds;
      if (row.seo?.title || row.seo?.description) product.seo = { title: row.seo.title || '', description: row.seo.description || '' };
      if (row.images?.length) {
        product.images = row.images.map((url, i) => ({ url, alt: product.title, position: i, isPrimary: i === 0 }));
      }

      for (const incoming of row.variants) {
        const existingVariant = product.variants.find((v) => v.sku === incoming.sku);
        if (existingVariant) {
          existingVariant.price = incoming.price;
          existingVariant.compareAtPrice = incoming.compareAtPrice;
          existingVariant.inventoryQuantity = incoming.inventoryQuantity;
          existingVariant.lowStockThreshold = incoming.lowStockThreshold;
          existingVariant.weightGrams = incoming.weightGrams;
          existingVariant.barcode = incoming.barcode;
          existingVariant.options = incoming.options;
          existingVariant.title = incoming.title;
        } else {
          product.variants.push({
            sku: incoming.sku || `${skuStem(product.title)}-${product.variants.length + 1}`,
            title: incoming.title,
            options: incoming.options,
            price: incoming.price,
            compareAtPrice: incoming.compareAtPrice,
            inventoryQuantity: incoming.inventoryQuantity,
            lowStockThreshold: incoming.lowStockThreshold,
            weightGrams: incoming.weightGrams,
            barcode: incoming.barcode,
          });
        }
      }

      await product.save();
      if (isNew) created += 1;
      else updated += 1;
    } catch (err) {
      failed += 1;
      errors.push({ row: row.firstRow ?? 0, field: 'handle', message: `${row.handle}: ${err.message}` });
    }
  }

  skipped += job.summary?.skip || 0;
  return { created, updated, skipped, failed, errors };
}

async function commitInventory(job) {
  let updated = 0;
  let failed = 0;
  const errors = [];

  for (const row of job.rows) {
    try {
      const update = { 'variants.$.inventoryQuantity': row.inventoryQuantity };
      if (row.lowStockThreshold !== null && row.lowStockThreshold !== undefined) {
        update['variants.$.lowStockThreshold'] = row.lowStockThreshold;
      }
      if (row.allowBackorder !== null && row.allowBackorder !== undefined) {
        update['variants.$.allowBackorder'] = row.allowBackorder;
      }
      const result = await Product.updateOne({ 'variants.sku': row.sku }, { $set: update });
      if (result.matchedCount === 0) {
        failed += 1;
        errors.push({ row: row.row, field: 'sku', message: `SKU "${row.sku}" disappeared before commit` });
      } else {
        updated += 1;
      }
    } catch (err) {
      failed += 1;
      errors.push({ row: row.row, field: 'sku', message: `${row.sku}: ${err.message}` });
    }
  }

  // Roll up denormalised totals for touched products.
  const productIds = [...new Set(job.rows.map((r) => r.productId))];
  for (const id of productIds) {
    const product = await Product.findById(id);
    if (product) {
      syncProductRollups(product);
      await product.save();
    }
  }

  return { created: 0, updated, skipped: job.summary?.skip || 0, failed, errors };
}

async function ensureCategory(slug, cache) {
  if (cache.has(slug)) return cache.get(slug);
  let category = await Category.findOne({ slug });
  if (!category) {
    category = await Category.create({ slug, name: titleise(slug) });
  }
  cache.set(slug, category._id);
  return category._id;
}

async function ensureCollection(slug, cache) {
  if (cache.has(slug)) return cache.get(slug);
  let collection = await Collection.findOne({ slug });
  if (!collection) {
    collection = await Collection.create({ slug, name: titleise(slug) });
  }
  cache.set(slug, collection._id);
  return collection._id;
}

const titleise = (slug) =>
  String(slug)
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

export async function listJobs({ skip = 0, limit = 25 } = {}) {
  const [jobs, total] = await Promise.all([
    ImportJob.find().sort({ createdAt: -1 }).skip(skip).limit(limit).select('-rows'),
    ImportJob.countDocuments(),
  ]);
  return { items: jobs.map((j) => j.toPublic()), total };
}

export default { previewImport, commitImport, templateFor, listJobs, PRODUCT_COLUMNS, INVENTORY_COLUMNS, rupeesToPaise, paiseToRupees };
