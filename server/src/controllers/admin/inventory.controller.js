import { z } from 'zod';
import asyncHandler from '../../middleware/asyncHandler.js';
import { ok } from '../../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import { inventoryRows, updateVariantInventory, adjustInventory } from '../../services/inventory.service.js';
import { record } from '../../services/activity.service.js';

export const schemas = {
  update: z.object({
    inventoryQuantity: z.coerce.number().int().min(0).optional(),
    lowStockThreshold: z.coerce.number().int().min(0).optional(),
    allowBackorder: z.boolean().optional(),
    incoming: z.coerce.number().int().min(0).optional(),
  }),
  adjust: z.object({
    adjustments: z
      .array(
        z.object({
          variantId: z.string().min(1),
          delta: z.coerce.number().int(),
          reason: z.string().max(200).optional().default(''),
        }),
      )
      .min(1, 'Provide at least one adjustment'),
  }),
};

export const list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50 });
  const { rows, total } = await inventoryRows({ q: req.query.q, lowStock: req.query.lowStock, skip, limit });
  return ok(res, rows, buildMeta({ page, limit, total }));
});

export const update = asyncHandler(async (req, res) => {
  const { variant, product } = await updateVariantInventory(req.params.variantId, req.body);
  await record(req, 'inventory.updated', 'variant', req.params.variantId, req.body);
  return ok(res, {
    variantId: String(variant._id),
    productId: String(product._id),
    sku: variant.sku,
    inventoryQuantity: variant.inventoryQuantity,
    lowStockThreshold: variant.lowStockThreshold,
    allowBackorder: variant.allowBackorder,
    incoming: variant.incoming,
    status:
      variant.inventoryQuantity <= 0
        ? 'out_of_stock'
        : variant.inventoryQuantity <= variant.lowStockThreshold
          ? 'low_stock'
          : 'in_stock',
  });
});

export const adjust = asyncHandler(async (req, res) => {
  const results = await adjustInventory(req.body.adjustments);
  await record(req, 'inventory.adjusted', 'variant', '', { count: results.length });
  return ok(res, results);
});

export default { schemas, list, update, adjust };
