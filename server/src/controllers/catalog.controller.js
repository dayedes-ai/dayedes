import { z } from 'zod';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Product from '../models/Product.js';
import asyncHandler from '../middleware/asyncHandler.js';
import ApiError from '../utils/apiError.js';
import { ok } from '../utils/apiResponse.js';
import { listProducts, findProduct, relatedProducts, serializeProduct, suggest } from '../services/product.service.js';

export const schemas = {
  listQuery: z
    .object({
      q: z.string().max(120).optional(),
      category: z.string().max(120).optional(),
      collection: z.string().max(120).optional(),
      size: z.union([z.string(), z.array(z.string())]).optional(),
      color: z.union([z.string(), z.array(z.string())]).optional(),
      minPrice: z.string().optional(),
      maxPrice: z.string().optional(),
      tags: z.union([z.string(), z.array(z.string())]).optional(),
      sort: z.enum(['newest', 'price_asc', 'price_desc', 'name_asc', 'popular']).optional(),
      page: z.string().optional(),
      limit: z.string().optional(),
      status: z.string().optional(),
      isFeatured: z.string().optional(),
      isNewArrival: z.string().optional(),
    })
    .passthrough(),
};

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await listProducts(req.query, { adminScope: false });
  return ok(res, items, meta);
});

export const detail = asyncHandler(async (req, res) => {
  const product = await findProduct(req.params.idOrSlug);
  if (!product) throw ApiError.notFound('That piece is no longer available.');
  const related = await relatedProducts(product);
  return ok(res, { ...serializeProduct(product), related });
});

export const related = asyncHandler(async (req, res) => {
  const product = await findProduct(req.params.idOrSlug);
  if (!product) throw ApiError.notFound('That piece is no longer available.');
  return ok(res, await relatedProducts(product, 4));
});

export const searchSuggest = asyncHandler(async (req, res) => ok(res, await suggest(req.query.q)));

/** Category tree with product counts. */
export const categoryTree = asyncHandler(async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find({ isActive: true }).sort({ position: 1, name: 1 }),
    Product.aggregate([{ $match: { status: 'published' } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const countById = new Map(counts.map((c) => [String(c._id), c.count]));

  const byParent = new Map();
  for (const category of categories) {
    const key = category.parentId ? String(category.parentId) : 'root';
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(category);
  }

  const build = (parentKey) =>
    (byParent.get(parentKey) || []).map((category) => {
      const children = build(String(category._id));
      const own = countById.get(String(category._id)) || 0;
      const total = own + children.reduce((acc, c) => acc + c.productCount, 0);
      return category.toPublic(total, children);
    });

  return ok(res, build('root'));
});

export const listCollections = asyncHandler(async (req, res) => {
  const [collections, counts] = await Promise.all([
    Collection.find({ isActive: true }).sort({ position: 1, name: 1 }),
    Product.aggregate([
      { $match: { status: 'published' } },
      { $unwind: '$collections' },
      { $group: { _id: '$collections', count: { $sum: 1 } } },
    ]),
  ]);
  const countById = new Map(counts.map((c) => [String(c._id), c.count]));
  return ok(res, collections.map((c) => c.toPublic(countById.get(String(c._id)) || 0)));
});

export const collectionDetail = asyncHandler(async (req, res) => {
  const collection = await Collection.findOne({ slug: req.params.slug, isActive: true });
  if (!collection) throw ApiError.notFound('That collection does not exist.');
  const { items, meta } = await listProducts({ ...req.query, collection: collection.slug }, { adminScope: false });
  const count = await Product.countDocuments({ collections: collection._id, status: 'published' });
  return ok(res, { collection: collection.toPublic(count), products: items }, meta);
});

export default { schemas, list, detail, related, searchSuggest, categoryTree, listCollections, collectionDetail };
