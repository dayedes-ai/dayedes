import { z } from 'zod';
import Category from '../../models/Category.js';
import Collection from '../../models/Collection.js';
import Product from '../../models/Product.js';
import asyncHandler from '../../middleware/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { ok, created } from '../../utils/apiResponse.js';
import { uniqueSlug } from '../../utils/slug.js';
import { record } from '../../services/activity.service.js';

const base = {
  name: z.string().min(1, 'A name is required').max(120),
  slug: z.string().max(120).optional(),
  description: z.string().max(4000).optional().default(''),
  image: z.string().max(500).optional().default(''),
  position: z.coerce.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
  seo: z.object({ title: z.string().max(200).optional(), description: z.string().max(400).optional() }).optional(),
};

export const schemas = {
  category: z.object({ ...base, parentId: z.string().nullable().optional() }),
  collection: z.object({ ...base, isFeatured: z.boolean().optional().default(false) }),
};
schemas.categoryPatch = schemas.category.partial();
schemas.collectionPatch = schemas.collection.partial();

const counts = async (Model, field) => {
  const rows = await Product.aggregate(
    field === 'collections'
      ? [{ $unwind: '$collections' }, { $group: { _id: '$collections', count: { $sum: 1 } } }]
      : [{ $group: { _id: '$category', count: { $sum: 1 } } }],
  );
  return new Map(rows.map((r) => [String(r._id), r.count]));
};

export const listCategories = asyncHandler(async (_req, res) => {
  const [categories, countMap] = await Promise.all([Category.find().sort({ position: 1, name: 1 }), counts(Category, 'category')]);
  return ok(res, categories.map((c) => c.toPublic(countMap.get(String(c._id)) || 0, [])));
});

export const createCategory = asyncHandler(async (req, res) => {
  const slug = await uniqueSlug(req.body.slug || req.body.name, async (candidate) => Boolean(await Category.exists({ slug: candidate })));
  const category = await Category.create({ ...req.body, slug, parentId: req.body.parentId || null });
  await record(req, 'category.created', 'category', category._id, { name: category.name });
  return created(res, category.toPublic(0, []));
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('That category does not exist.');
  Object.entries(req.body).forEach(([key, value]) => {
    if (value !== undefined && key !== 'slug') category[key] = value;
  });
  if (req.body.slug && req.body.slug !== category.slug) {
    category.slug = await uniqueSlug(req.body.slug, async (candidate) =>
      Boolean(await Category.exists({ slug: candidate, _id: { $ne: category._id } })),
    );
  }
  await category.save();
  await record(req, 'category.updated', 'category', category._id, req.body);
  return ok(res, category.toPublic(0, []));
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const inUse = await Product.countDocuments({ category: req.params.id });
  if (inUse) throw new ApiError('CONFLICT', `That category still has ${inUse} product(s) assigned.`);
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw ApiError.notFound('That category does not exist.');
  await Category.updateMany({ parentId: category._id }, { $set: { parentId: null } });
  await record(req, 'category.deleted', 'category', req.params.id, { name: category.name });
  return ok(res, { deleted: true, id: req.params.id });
});

export const listCollectionsAdmin = asyncHandler(async (_req, res) => {
  const [collections, countMap] = await Promise.all([
    Collection.find().sort({ position: 1, name: 1 }),
    counts(Collection, 'collections'),
  ]);
  return ok(res, collections.map((c) => c.toPublic(countMap.get(String(c._id)) || 0)));
});

export const createCollection = asyncHandler(async (req, res) => {
  const slug = await uniqueSlug(req.body.slug || req.body.name, async (candidate) =>
    Boolean(await Collection.exists({ slug: candidate })),
  );
  const collection = await Collection.create({ ...req.body, slug });
  await record(req, 'collection.created', 'collection', collection._id, { name: collection.name });
  return created(res, collection.toPublic(0));
});

export const updateCollection = asyncHandler(async (req, res) => {
  const collection = await Collection.findById(req.params.id);
  if (!collection) throw ApiError.notFound('That collection does not exist.');
  Object.entries(req.body).forEach(([key, value]) => {
    if (value !== undefined && key !== 'slug') collection[key] = value;
  });
  if (req.body.slug && req.body.slug !== collection.slug) {
    collection.slug = await uniqueSlug(req.body.slug, async (candidate) =>
      Boolean(await Collection.exists({ slug: candidate, _id: { $ne: collection._id } })),
    );
  }
  await collection.save();
  await record(req, 'collection.updated', 'collection', collection._id, req.body);
  return ok(res, collection.toPublic(0));
});

export const deleteCollection = asyncHandler(async (req, res) => {
  const collection = await Collection.findByIdAndDelete(req.params.id);
  if (!collection) throw ApiError.notFound('That collection does not exist.');
  await Product.updateMany({ collections: collection._id }, { $pull: { collections: collection._id } });
  await record(req, 'collection.deleted', 'collection', req.params.id, { name: collection.name });
  return ok(res, { deleted: true, id: req.params.id });
});

export default {
  schemas,
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listCollectionsAdmin,
  createCollection,
  updateCollection,
  deleteCollection,
};
