import mongoose from 'mongoose';
import Product from '../models/Product.js';
import ApiError from '../utils/apiError.js';
import logger from '../config/logger.js';
import { supportsTransactions } from '../config/db.js';

/**
 * Inventory is authoritative: nothing leaves the warehouse without a guarded,
 * atomic decrement. Where the deployment has a replica set we do the whole
 * thing in a transaction; on a standalone mongod we fall back to conditional
 * `findOneAndUpdate` calls with compensating rollback.
 */

/** Throws CONFLICT with a per-line breakdown when anything is short. */
export async function assertStock(lines) {
  const productIds = [...new Set(lines.map((l) => String(l.productId)))];
  const products = await Product.find({ _id: { $in: productIds } }).select('title status variants');
  const index = new Map();
  for (const p of products) for (const v of p.variants) index.set(String(v._id), { product: p, variant: v });

  const problems = [];
  for (const line of lines) {
    const found = index.get(String(line.variantId));
    if (!found || found.product.status !== 'published') {
      problems.push({ variantId: String(line.variantId), message: 'No longer available', available: 0 });
      continue;
    }
    const { variant, product } = found;
    const available = variant.inventoryQuantity ?? 0;
    if (!variant.allowBackorder && available < line.quantity) {
      problems.push({
        variantId: String(line.variantId),
        title: `${product.title} — ${variant.title || variant.sku}`,
        message: available > 0 ? `Only ${available} left` : 'Out of stock',
        available,
        requested: line.quantity,
      });
    }
  }

  if (problems.length) {
    throw new ApiError('CONFLICT', 'Some items are no longer available in the quantity requested.', problems);
  }
  return index;
}

/** One conditional decrement. Returns false when the guard did not match. */
async function decrementOne({ productId, variantId, quantity }, session) {
  const options = session ? { session, new: true } : { new: true };
  const result = await Product.findOneAndUpdate(
    {
      _id: productId,
      variants: {
        $elemMatch: {
          _id: variantId,
          $or: [{ inventoryQuantity: { $gte: quantity } }, { allowBackorder: true }],
        },
      },
    },
    { $inc: { 'variants.$.inventoryQuantity': -quantity, totalInventory: -quantity } },
    options,
  );
  return result;
}

async function incrementOne({ productId, variantId, quantity }, session) {
  const options = session ? { session } : {};
  return Product.updateOne(
    { _id: productId, 'variants._id': variantId },
    { $inc: { 'variants.$.inventoryQuantity': quantity, totalInventory: quantity } },
    options,
  );
}

/** Backorder lines can drive stock negative; normalise them back to zero. */
async function clampNegative(productId, variantId, session) {
  const options = session ? { session } : {};
  await Product.updateOne(
    { _id: productId, variants: { $elemMatch: { _id: variantId, inventoryQuantity: { $lt: 0 } } } },
    [
      {
        $set: {
          variants: {
            $map: {
              input: '$variants',
              as: 'v',
              in: {
                $cond: [
                  { $eq: ['$$v._id', new mongoose.Types.ObjectId(String(variantId))] },
                  { $mergeObjects: ['$$v', { inventoryQuantity: { $max: ['$$v.inventoryQuantity', 0] } }] },
                  '$$v',
                ],
              },
            },
          },
        },
      },
    ],
    options,
  );
}

/**
 * Decrement stock for every line, all-or-nothing.
 * Returns `{ lowStock: [...] }` so the caller can raise low-stock flags.
 */
export async function decrementStock(lines, { session = null } = {}) {
  await assertStock(lines);

  const applied = [];
  try {
    for (const line of lines) {
      // eslint-disable-next-line no-await-in-loop
      const updated = await decrementOne(line, session);
      if (!updated) {
        throw new ApiError('CONFLICT', 'Stock changed while you were checking out. Please review your bag.', [
          { variantId: String(line.variantId), message: 'Insufficient stock' },
        ]);
      }
      applied.push(line);
      // eslint-disable-next-line no-await-in-loop
      await clampNegative(line.productId, line.variantId, session);
    }
  } catch (err) {
    if (!session) {
      // No transaction available — compensate by putting back what we took.
      for (const line of applied.reverse()) {
        // eslint-disable-next-line no-await-in-loop
        await incrementOne(line, null).catch((e) => logger.error('inventory rollback failed', { message: e.message }));
      }
    }
    throw err;
  }

  return { lowStock: await lowStockFlags(lines.map((l) => l.variantId), session) };
}

/** Put stock back — cancellations and refunds. */
export async function restockStock(lines, { session = null } = {}) {
  for (const line of lines) {
    // eslint-disable-next-line no-await-in-loop
    await incrementOne(line, session);
  }
  return true;
}

/** Which of these variants are now at or below their low-stock threshold. */
export async function lowStockFlags(variantIds, session = null) {
  const ids = variantIds.map((id) => new mongoose.Types.ObjectId(String(id)));
  const query = Product.find({ 'variants._id': { $in: ids } }).select('title variants');
  if (session) query.session(session);
  const products = await query;
  const flags = [];
  for (const product of products) {
    for (const variant of product.variants) {
      if (!ids.some((id) => id.equals(variant._id))) continue;
      if ((variant.inventoryQuantity ?? 0) <= (variant.lowStockThreshold ?? 0)) {
        flags.push({
          productId: String(product._id),
          variantId: String(variant._id),
          sku: variant.sku,
          title: `${product.title} — ${variant.title || variant.sku}`,
          inventoryQuantity: variant.inventoryQuantity ?? 0,
          lowStockThreshold: variant.lowStockThreshold ?? 0,
        });
      }
    }
  }
  return flags;
}

/**
 * Run `work(session)` inside a transaction when the cluster supports one,
 * otherwise run it with `null` so callers use the guarded-update path.
 */
export async function withInventoryTransaction(work) {
  const canTransact = await supportsTransactions();
  if (!canTransact) return work(null);

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

/** Variant-level inventory rows for the admin inventory screen. */
export async function inventoryRows({ q, lowStock, skip = 0, limit = 50 } = {}) {
  const pipeline = [
    { $unwind: '$variants' },
    {
      $project: {
        variantId: '$variants._id',
        productId: '$_id',
        sku: '$variants.sku',
        productTitle: '$title',
        variantTitle: '$variants.title',
        thumbnail: { $ifNull: [{ $arrayElemAt: ['$images.url', 0] }, ''] },
        inventoryQuantity: { $ifNull: ['$variants.inventoryQuantity', 0] },
        reserved: { $ifNull: ['$variants.reserved', 0] },
        incoming: { $ifNull: ['$variants.incoming', 0] },
        lowStockThreshold: { $ifNull: ['$variants.lowStockThreshold', 0] },
        allowBackorder: '$variants.allowBackorder',
        price: '$variants.price',
        productStatus: '$status',
      },
    },
    {
      $addFields: {
        status: {
          $switch: {
            branches: [
              { case: { $lte: ['$inventoryQuantity', 0] }, then: 'out_of_stock' },
              { case: { $lte: ['$inventoryQuantity', '$lowStockThreshold'] }, then: 'low_stock' },
            ],
            default: 'in_stock',
          },
        },
      },
    },
  ];

  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    pipeline.push({ $match: { $or: [{ sku: rx }, { productTitle: rx }, { variantTitle: rx }] } });
  }
  if (lowStock === true || lowStock === 'true') {
    pipeline.push({ $match: { status: { $in: ['low_stock', 'out_of_stock'] } } });
  }

  const countPipeline = [...pipeline, { $count: 'total' }];
  pipeline.push({ $sort: { inventoryQuantity: 1, productTitle: 1 } }, { $skip: skip }, { $limit: limit });

  const [rows, counted] = await Promise.all([Product.aggregate(pipeline), Product.aggregate(countPipeline)]);
  return {
    rows: rows.map((r) => ({
      ...r,
      variantId: String(r.variantId),
      productId: String(r.productId),
    })),
    total: counted[0]?.total || 0,
  };
}

/** Absolute set of stock levels for one variant. */
export async function updateVariantInventory(variantId, patch) {
  const product = await Product.findOne({ 'variants._id': variantId });
  if (!product) throw ApiError.notFound('Variant not found');
  const variant = product.variants.id(variantId);
  if (patch.inventoryQuantity !== undefined) variant.inventoryQuantity = Math.max(0, patch.inventoryQuantity);
  if (patch.lowStockThreshold !== undefined) variant.lowStockThreshold = Math.max(0, patch.lowStockThreshold);
  if (patch.allowBackorder !== undefined) variant.allowBackorder = patch.allowBackorder;
  if (patch.incoming !== undefined) variant.incoming = Math.max(0, patch.incoming);
  await product.save();
  return { product, variant };
}

/** Relative adjustments, e.g. stock takes and returns. */
export async function adjustInventory(adjustments) {
  const results = [];
  for (const adjustment of adjustments) {
    // eslint-disable-next-line no-await-in-loop
    const product = await Product.findOne({ 'variants._id': adjustment.variantId });
    if (!product) {
      results.push({ variantId: adjustment.variantId, ok: false, message: 'Variant not found' });
      continue;
    }
    const variant = product.variants.id(adjustment.variantId);
    const before = variant.inventoryQuantity ?? 0;
    variant.inventoryQuantity = Math.max(0, before + adjustment.delta);
    // eslint-disable-next-line no-await-in-loop
    await product.save();
    results.push({
      variantId: String(variant._id),
      sku: variant.sku,
      ok: true,
      before,
      after: variant.inventoryQuantity,
      delta: adjustment.delta,
      reason: adjustment.reason || '',
      isLowStock: variant.inventoryQuantity <= (variant.lowStockThreshold ?? 0),
    });
  }
  return results;
}

export async function countLowStock() {
  const [row] = await Product.aggregate([
    { $unwind: '$variants' },
    { $match: { $expr: { $lte: ['$variants.inventoryQuantity', '$variants.lowStockThreshold'] } } },
    { $count: 'total' },
  ]);
  return row?.total || 0;
}

export default {
  assertStock,
  decrementStock,
  restockStock,
  lowStockFlags,
  withInventoryTransaction,
  inventoryRows,
  updateVariantInventory,
  adjustInventory,
  countLowStock,
};
