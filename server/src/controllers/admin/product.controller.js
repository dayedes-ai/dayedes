import { z } from 'zod';
import Product from '../../models/Product.js';
import asyncHandler from '../../middleware/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { ok, created } from '../../utils/apiResponse.js';
import { listProducts, serializeProduct } from '../../services/product.service.js';
import { uniqueSlug, toSlug, skuStem } from '../../utils/slug.js';
import { record } from '../../services/activity.service.js';
import { PRODUCT_STATUS, DEFAULT_LOW_STOCK_THRESHOLD } from '../../config/constants.js';

const imageSchema = z.object({
  id: z.string().optional(),
  url: z.string().min(1),
  alt: z.string().max(300).optional().default(''),
  position: z.coerce.number().int().min(0).optional(),
  isPrimary: z.boolean().optional(),
});

const variantSchema = z.object({
  id: z.string().optional(),
  sku: z.string().max(60).optional(),
  title: z.string().max(200).optional(),
  options: z.record(z.string()).optional().default({}),
  price: z.coerce.number().int().min(0, 'Price must be a positive integer in paise'),
  compareAtPrice: z.coerce.number().int().min(0).nullable().optional(),
  inventoryQuantity: z.coerce.number().int().min(0).optional().default(0),
  lowStockThreshold: z.coerce.number().int().min(0).optional().default(DEFAULT_LOW_STOCK_THRESHOLD),
  allowBackorder: z.boolean().optional().default(false),
  weightGrams: z.coerce.number().int().min(0).optional().default(0),
  barcode: z.string().max(60).optional().default(''),
  image: z.string().nullable().optional(),
});

export const schemas = {
  create: z.object({
    title: z.string().min(1, 'A title is required').max(200),
    slug: z.string().max(200).optional(),
    handle: z.string().max(200).optional(),
    subtitle: z.string().max(300).optional().default(''),
    description: z.string().max(20000).optional().default(''),
    status: z.enum(PRODUCT_STATUS).optional().default('draft'),
    category: z.string().nullable().optional(),
    collections: z.array(z.string()).optional().default([]),
    images: z.array(imageSchema).optional().default([]),
    variants: z.array(variantSchema).min(1, 'At least one variant is required'),
    material: z.string().max(500).optional().default(''),
    careInstructions: z.string().max(2000).optional().default(''),
    fitNotes: z.string().max(2000).optional().default(''),
    sizeGuideKey: z.string().max(60).optional().default('womens-apparel'),
    tags: z.array(z.string().max(40)).optional().default([]),
    isFeatured: z.boolean().optional().default(false),
    isNewArrival: z.boolean().optional().default(false),
    seo: z.object({ title: z.string().max(200).optional(), description: z.string().max(400).optional() }).optional(),
  }),
  bulk: z.object({
    action: z.enum(['publish', 'unpublish', 'archive', 'delete', 'assign-category']),
    ids: z.array(z.string()).min(1, 'Select at least one product'),
    payload: z.record(z.any()).optional().default({}),
  }),
  variant: variantSchema,
  reorder: z.object({ imageIds: z.array(z.string()).min(1) }),
};
schemas.update = schemas.create.partial().extend({ variants: z.array(variantSchema).optional() });

const populate = (query) => query.populate('category', 'name slug').populate('collections', 'name slug');

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await listProducts(req.query, { adminScope: true, withFacets: false });
  return ok(res, items, meta);
});

export const detail = asyncHandler(async (req, res) => {
  const product = await populate(Product.findById(req.params.id));
  if (!product) throw ApiError.notFound('That product does not exist.');
  return ok(res, serializeProduct(product));
});

const applyVariantDefaults = (product, variants) =>
  variants.map((variant, index) => ({
    ...variant,
    sku: variant.sku || `DYD-${skuStem(product.title)}-${String(index + 1).padStart(2, '0')}`,
    title: variant.title || Object.values(variant.options || {}).join(' / ') || `Variant ${index + 1}`,
  }));

export const create = asyncHandler(async (req, res) => {
  const body = req.body;
  const base = body.slug || body.handle || body.title;
  const slug = await uniqueSlug(base, async (candidate) => Boolean(await Product.exists({ slug: candidate })));

  const product = new Product({
    ...body,
    slug,
    handle: body.handle ? toSlug(body.handle) : slug,
    category: body.category || null,
    collections: body.collections || [],
  });
  product.variants = applyVariantDefaults(product, body.variants);
  await product.save();
  await record(req, 'product.created', 'product', product._id, { title: product.title, status: product.status });
  const saved = await populate(Product.findById(product._id));
  return created(res, serializeProduct(saved));
});

export const update = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('That product does not exist.');
  const body = req.body;

  if (body.slug && body.slug !== product.slug) {
    product.slug = await uniqueSlug(body.slug, async (candidate) =>
      Boolean(await Product.exists({ slug: candidate, _id: { $ne: product._id } })),
    );
  }
  const simple = [
    'title', 'subtitle', 'description', 'status', 'material', 'careInstructions', 'fitNotes',
    'sizeGuideKey', 'tags', 'isFeatured', 'isNewArrival',
  ];
  simple.forEach((key) => {
    if (body[key] !== undefined) product[key] = body[key];
  });
  if (body.handle !== undefined) product.handle = toSlug(body.handle) || product.handle;
  if (body.category !== undefined) product.category = body.category || null;
  if (body.collections !== undefined) product.collections = body.collections;
  if (body.seo !== undefined) product.seo = { title: body.seo?.title || '', description: body.seo?.description || '' };
  if (body.images !== undefined) {
    product.images = body.images.map((image, index) => ({
      _id: image.id || undefined,
      url: image.url,
      alt: image.alt || product.title,
      position: image.position ?? index,
      isPrimary: image.isPrimary ?? index === 0,
    }));
  }
  if (body.variants !== undefined) {
    const incoming = applyVariantDefaults(product, body.variants);
    const kept = [];
    for (const variant of incoming) {
      const existing = variant.id ? product.variants.id(variant.id) : null;
      if (existing) {
        Object.entries(variant).forEach(([key, value]) => {
          if (key !== 'id' && value !== undefined) existing[key] = value;
        });
        kept.push(existing);
      } else {
        product.variants.push(variant);
        kept.push(product.variants[product.variants.length - 1]);
      }
    }
    const keptIds = kept.map((v) => String(v._id));
    product.variants = product.variants.filter((v) => keptIds.includes(String(v._id)));
  }

  await product.save();
  await record(req, 'product.updated', 'product', product._id, { fields: Object.keys(body) });
  const saved = await populate(Product.findById(product._id));
  return ok(res, serializeProduct(saved));
});

export const remove = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw ApiError.notFound('That product does not exist.');
  await record(req, 'product.deleted', 'product', req.params.id, { title: product.title });
  return ok(res, { deleted: true, id: req.params.id });
});

export const bulk = asyncHandler(async (req, res) => {
  const { action, ids, payload } = req.body;
  let result;
  switch (action) {
    case 'publish':
      result = await Product.updateMany({ _id: { $in: ids } }, { $set: { status: 'published', publishedAt: new Date() } });
      break;
    case 'unpublish':
      result = await Product.updateMany({ _id: { $in: ids } }, { $set: { status: 'draft' } });
      break;
    case 'archive':
      result = await Product.updateMany({ _id: { $in: ids } }, { $set: { status: 'archived' } });
      break;
    case 'delete':
      result = await Product.deleteMany({ _id: { $in: ids } });
      break;
    case 'assign-category':
      if (!payload?.categoryId) throw ApiError.validation('A categoryId is required for that action.');
      result = await Product.updateMany({ _id: { $in: ids } }, { $set: { category: payload.categoryId } });
      break;
    default:
      throw ApiError.validation('Unknown bulk action');
  }
  await record(req, `product.bulk.${action}`, 'product', '', { ids, payload });
  return ok(res, { action, affected: result.modifiedCount ?? result.deletedCount ?? 0, ids });
});

export const addVariant = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('That product does not exist.');
  const [variant] = applyVariantDefaults(product, [req.body]);
  product.variants.push(variant);
  await product.save();
  await record(req, 'product.variant.created', 'product', product._id, { sku: variant.sku });
  const saved = await populate(Product.findById(product._id));
  return created(res, serializeProduct(saved));
});

export const updateVariant = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('That product does not exist.');
  const variant = product.variants.id(req.params.variantId);
  if (!variant) throw ApiError.notFound('That variant does not exist.');
  Object.entries(req.body).forEach(([key, value]) => {
    if (key !== 'id' && value !== undefined) variant[key] = value;
  });
  await product.save();
  await record(req, 'product.variant.updated', 'product', product._id, { variantId: req.params.variantId });
  const saved = await populate(Product.findById(product._id));
  return ok(res, serializeProduct(saved));
});

export const removeVariant = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('That product does not exist.');
  const variant = product.variants.id(req.params.variantId);
  if (!variant) throw ApiError.notFound('That variant does not exist.');
  if (product.variants.length === 1) throw ApiError.validation('A product must keep at least one variant.');
  variant.deleteOne();
  await product.save();
  await record(req, 'product.variant.deleted', 'product', product._id, { variantId: req.params.variantId });
  const saved = await populate(Product.findById(product._id));
  return ok(res, serializeProduct(saved));
});

export const reorderImages = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('That product does not exist.');
  const order = req.body.imageIds;
  const byId = new Map(product.images.map((i) => [String(i._id), i]));
  const reordered = order.map((id) => byId.get(String(id))).filter(Boolean);
  const remainder = product.images.filter((i) => !order.includes(String(i._id)));
  product.images = [...reordered, ...remainder].map((image, index) => ({
    _id: image._id,
    url: image.url,
    alt: image.alt,
    position: index,
    isPrimary: index === 0,
  }));
  await product.save();
  await record(req, 'product.images.reordered', 'product', product._id, { imageIds: order });
  const saved = await populate(Product.findById(product._id));
  return ok(res, serializeProduct(saved));
});

export const removeImage = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('That product does not exist.');
  const image = product.images.id(req.params.imageId);
  if (!image) throw ApiError.notFound('That image does not exist.');
  image.deleteOne();
  await product.save();
  await record(req, 'product.image.deleted', 'product', product._id, { imageId: req.params.imageId });
  const saved = await populate(Product.findById(product._id));
  return ok(res, serializeProduct(saved));
});

export const duplicate = asyncHandler(async (req, res) => {
  const source = await Product.findById(req.params.id);
  if (!source) throw ApiError.notFound('That product does not exist.');
  const copy = source.toObject();
  delete copy._id;
  delete copy.createdAt;
  delete copy.updatedAt;
  copy.title = `${source.title} (copy)`;
  copy.slug = await uniqueSlug(`${source.slug}-copy`, async (candidate) => Boolean(await Product.exists({ slug: candidate })));
  copy.handle = copy.slug;
  copy.status = 'draft';
  copy.publishedAt = null;
  copy.salesCount = 0;
  copy.variants = (copy.variants || []).map((variant, index) => {
    const clone = { ...variant };
    delete clone._id;
    clone.sku = `${variant.sku}-C${index + 1}`;
    return clone;
  });
  copy.images = (copy.images || []).map((image) => {
    const clone = { ...image };
    delete clone._id;
    return clone;
  });
  const product = await Product.create(copy);
  await record(req, 'product.duplicated', 'product', product._id, { from: req.params.id });
  const saved = await populate(Product.findById(product._id));
  return created(res, serializeProduct(saved));
});

export default {
  schemas,
  list,
  detail,
  create,
  update,
  remove,
  bulk,
  addVariant,
  updateVariant,
  removeVariant,
  reorderImages,
  removeImage,
  duplicate,
};
