import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import { escapeRegex } from '../utils/sanitize.js';
import { parsePagination, buildMeta } from '../utils/pagination.js';
import { CURRENCY } from '../config/constants.js';

const isObjectId = (v) => mongoose.isValidObjectId(v);

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { priceMin: 1 },
  price_desc: { priceMin: -1 },
  name_asc: { title: 1 },
  popular: { salesCount: -1, createdAt: -1 },
};

/** Contract-shaped product object. Accepts a populated or plain document. */
export function serializeProduct(product, { includeVariants = true } = {}) {
  if (!product) return null;
  const p = typeof product.toObject === 'function' ? product.toObject({ virtuals: false }) : product;

  const images = [...(p.images || [])]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((img) => ({
      id: String(img._id),
      url: img.url,
      alt: img.alt || p.title,
      position: img.position ?? 0,
      isPrimary: Boolean(img.isPrimary),
    }));

  const prices = (p.variants || []).map((v) => v.price).filter((n) => typeof n === 'number');

  const category =
    p.category && typeof p.category === 'object' && p.category.name
      ? { id: String(p.category._id), name: p.category.name, slug: p.category.slug }
      : null;

  const collections = (p.collections || [])
    .filter((c) => c && typeof c === 'object' && c.name)
    .map((c) => ({ id: String(c._id), name: c.name, slug: c.slug }));

  const out = {
    id: String(p._id),
    slug: p.slug,
    handle: p.handle || p.slug,
    title: p.title,
    subtitle: p.subtitle || '',
    description: p.description || '',
    status: p.status,
    category,
    categoryId: p.category ? String(p.category._id || p.category) : null,
    collections,
    images,
    thumbnail: images.find((i) => i.isPrimary)?.url || images[0]?.url || '',
    priceRange: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    currency: p.currency || CURRENCY,
    compareAtPrice: p.compareAtPrice ?? null,
    options: (p.options || []).map((o) => ({ name: o.name, values: o.values || [] })),
    material: p.material || '',
    careInstructions: p.careInstructions || '',
    fitNotes: p.fitNotes || '',
    sizeGuideKey: p.sizeGuideKey || 'womens-apparel',
    tags: p.tags || [],
    isFeatured: Boolean(p.isFeatured),
    isNewArrival: Boolean(p.isNewArrival),
    rating: { average: p.rating?.average ?? 0, count: p.rating?.count ?? 0 },
    totalInventory: p.totalInventory ?? 0,
    salesCount: p.salesCount ?? 0,
    seo: { title: p.seo?.title || '', description: p.seo?.description || '' },
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };

  if (includeVariants) {
    out.variants = (p.variants || []).map((v) => ({
      id: String(v._id),
      sku: v.sku,
      title: v.title || Object.values(v.options || {}).join(' / '),
      options: v.options || {},
      price: v.price,
      compareAtPrice: v.compareAtPrice ?? null,
      inventoryQuantity: v.inventoryQuantity ?? 0,
      reserved: v.reserved ?? 0,
      incoming: v.incoming ?? 0,
      lowStockThreshold: v.lowStockThreshold ?? 0,
      allowBackorder: Boolean(v.allowBackorder),
      weightGrams: v.weightGrams ?? 0,
      barcode: v.barcode || '',
      image: v.image || null,
      inStock: Boolean(v.allowBackorder) || (v.inventoryQuantity ?? 0) > 0,
      isLowStock: (v.inventoryQuantity ?? 0) <= (v.lowStockThreshold ?? 0),
    }));
  }

  return out;
}

/** Build the Mongo filter for a storefront/admin product query. */
export async function buildProductFilter(query = {}, { adminScope = false } = {}) {
  const filter = {};

  if (adminScope) {
    if (query.status) filter.status = query.status;
  } else {
    filter.status = 'published';
  }

  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ title: rx }, { subtitle: rx }, { description: rx }, { tags: rx }, { 'variants.sku': rx }];
  }

  if (query.category) {
    const category = isObjectId(query.category)
      ? await Category.findById(query.category).select('_id')
      : await Category.findOne({ slug: query.category }).select('_id');
    // Include direct children so /shop/dresses also shows sub-categories.
    if (category) {
      const children = await Category.find({ parentId: category._id }).select('_id');
      filter.category = { $in: [category._id, ...children.map((c) => c._id)] };
    } else {
      filter.category = null;
    }
  }

  if (query.collection) {
    const collection = isObjectId(query.collection)
      ? await Collection.findById(query.collection).select('_id')
      : await Collection.findOne({ slug: query.collection }).select('_id');
    filter.collections = collection ? collection._id : null;
  }

  const sizes = toArray(query.size);
  const colors = toArray(query.color);
  const optionClauses = [];
  if (sizes.length) optionClauses.push({ 'variants.options.Size': { $in: sizes } });
  if (colors.length) optionClauses.push({ 'variants.options.Colour': { $in: colors } });
  if (optionClauses.length) filter.$and = [...(filter.$and || []), ...optionClauses];

  const tags = toArray(query.tags);
  if (tags.length) filter.tags = { $in: tags };

  const min = Number.parseInt(query.minPrice, 10);
  const max = Number.parseInt(query.maxPrice, 10);
  if (Number.isFinite(min) || Number.isFinite(max)) {
    filter.priceMin = {};
    if (Number.isFinite(min)) filter.priceMin.$gte = min;
    if (Number.isFinite(max)) filter.priceMin.$lte = max;
  }

  if (query.isFeatured !== undefined) filter.isFeatured = query.isFeatured === true || query.isFeatured === 'true';
  if (query.isNewArrival !== undefined) filter.isNewArrival = query.isNewArrival === true || query.isNewArrival === 'true';

  if (query.lowStock === true || query.lowStock === 'true') {
    filter.$expr = {
      $anyElementTrue: {
        $map: {
          input: '$variants',
          as: 'v',
          in: { $lte: ['$$v.inventoryQuantity', '$$v.lowStockThreshold'] },
        },
      },
    };
  }

  return filter;
}

const toArray = (value) => {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  return String(value)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

/** Facets for the storefront filter rail, computed over the *unfiltered-by-facet* result set. */
export async function buildFacets(filter) {
  const [categoryAgg, optionAgg, priceAgg] = await Promise.all([
    Product.aggregate([
      { $match: filter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      { $sort: { count: -1 } },
    ]),
    Product.aggregate([
      { $match: filter },
      { $unwind: '$variants' },
      {
        $group: {
          _id: null,
          sizes: { $addToSet: '$variants.options.Size' },
          colors: { $addToSet: '$variants.options.Colour' },
        },
      },
    ]),
    Product.aggregate([
      { $match: filter },
      { $group: { _id: null, min: { $min: '$priceMin' }, max: { $max: '$priceMax' } } },
    ]),
  ]);

  const sizeCounts = await Product.aggregate([
    { $match: filter },
    { $unwind: '$variants' },
    { $group: { _id: '$variants.options.Size', count: { $addToSet: '$_id' } } },
    { $project: { count: { $size: '$count' } } },
  ]);
  const colorCounts = await Product.aggregate([
    { $match: filter },
    { $unwind: '$variants' },
    { $group: { _id: '$variants.options.Colour', count: { $addToSet: '$_id' } } },
    { $project: { count: { $size: '$count' } } },
  ]);

  const clean = (rows) =>
    rows
      .filter((r) => r._id !== null && r._id !== undefined && r._id !== '')
      .map((r) => ({ value: String(r._id), label: String(r._id), count: r.count }))
      .sort((a, b) => a.label.localeCompare(b.label));

  return {
    categories: categoryAgg
      .filter((r) => r.category)
      .map((r) => ({ value: r.category.slug, label: r.category.name, count: r.count })),
    sizes: clean(sizeCounts),
    colors: clean(colorCounts),
    tags: [],
    priceRange: { min: priceAgg[0]?.min ?? 0, max: priceAgg[0]?.max ?? 0 },
    optionNames: optionAgg[0] ? Object.keys(optionAgg[0]).filter((k) => k !== '_id') : [],
  };
}

/** Paginated product list + facets. */
export async function listProducts(query = {}, { adminScope = false, withFacets = true } = {}) {
  const { page, limit, skip } = parsePagination(query, { defaultLimit: adminScope ? 25 : 20 });
  const filter = await buildProductFilter(query, { adminScope });
  const sort = SORTS[query.sort] || (query.q ? SORTS.popular : SORTS.newest);

  const [docs, total, facets] = await Promise.all([
    Product.find(filter).populate('category', 'name slug').populate('collections', 'name slug').sort(sort).skip(skip).limit(limit),
    Product.countDocuments(filter),
    withFacets ? buildFacets(filter) : Promise.resolve(undefined),
  ]);

  const meta = buildMeta({ page, limit, total });
  if (facets) meta.facets = facets;

  return { items: docs.map((d) => serializeProduct(d)), meta };
}

export async function findProduct(idOrSlug, { adminScope = false } = {}) {
  const filter = isObjectId(idOrSlug) ? { _id: idOrSlug } : { $or: [{ slug: idOrSlug }, { handle: idOrSlug }] };
  if (!adminScope) filter.status = 'published';
  return Product.findOne(filter).populate('category', 'name slug').populate('collections', 'name slug');
}

/** Four related items — same category first, then shared collections, then newest. */
export async function relatedProducts(product, limit = 4) {
  if (!product) return [];
  const base = { _id: { $ne: product._id }, status: 'published' };
  const byCategory = product.category
    ? await Product.find({ ...base, category: product.category._id || product.category })
        .populate('category', 'name slug')
        .limit(limit)
    : [];

  let results = [...byCategory];
  if (results.length < limit && (product.collections || []).length) {
    const ids = results.map((r) => r._id);
    const byCollection = await Product.find({
      ...base,
      _id: { $nin: [product._id, ...ids] },
      collections: { $in: (product.collections || []).map((c) => c._id || c) },
    })
      .populate('category', 'name slug')
      .limit(limit - results.length);
    results = [...results, ...byCollection];
  }
  if (results.length < limit) {
    const ids = results.map((r) => r._id);
    const fill = await Product.find({ ...base, _id: { $nin: [product._id, ...ids] } })
      .populate('category', 'name slug')
      .sort({ createdAt: -1 })
      .limit(limit - results.length);
    results = [...results, ...fill];
  }
  return results.map((r) => serializeProduct(r));
}

/** Typeahead — max 8 of each entity. */
export async function suggest(q) {
  const term = String(q || '').trim();
  if (term.length < 2) return { products: [], categories: [], collections: [] };
  const rx = new RegExp(escapeRegex(term), 'i');

  const [products, categories, collections] = await Promise.all([
    Product.find({ status: 'published', $or: [{ title: rx }, { tags: rx }, { subtitle: rx }] })
      .sort({ salesCount: -1 })
      .limit(8),
    Category.find({ isActive: true, name: rx }).limit(8),
    Collection.find({ isActive: true, name: rx }).limit(8),
  ]);

  return {
    products: products.map((p) => ({
      id: String(p._id),
      slug: p.slug,
      title: p.title,
      thumbnail: (p.images || []).find((i) => i.isPrimary)?.url || p.images?.[0]?.url || '',
      price: p.priceMin,
    })),
    categories: categories.map((c) => ({ id: String(c._id), name: c.name, slug: c.slug })),
    collections: collections.map((c) => ({ id: String(c._id), name: c.name, slug: c.slug })),
  };
}

export default { serializeProduct, listProducts, findProduct, relatedProducts, suggest, buildProductFilter, buildFacets };
