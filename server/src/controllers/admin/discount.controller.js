import { z } from 'zod';
import Discount from '../../models/Discount.js';
import asyncHandler from '../../middleware/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { ok, created } from '../../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import { record } from '../../services/activity.service.js';
import { DISCOUNT_TYPES } from '../../config/constants.js';

export const schemas = {
  create: z.object({
    code: z.string().min(3, 'A code needs at least 3 characters').max(40),
    description: z.string().max(300).optional().default(''),
    type: z.enum(DISCOUNT_TYPES),
    value: z.coerce.number().min(0).default(0),
    minSubtotal: z.coerce.number().int().min(0).optional().default(0),
    startsAt: z.coerce.date().nullable().optional(),
    endsAt: z.coerce.date().nullable().optional(),
    usageLimit: z.coerce.number().int().positive().nullable().optional(),
    perCustomerLimit: z.coerce.number().int().positive().nullable().optional(),
    appliesTo: z
      .object({ type: z.enum(['all', 'products', 'categories']).default('all'), ids: z.array(z.string()).default([]) })
      .optional()
      .default({ type: 'all', ids: [] }),
    isActive: z.boolean().optional().default(true),
  }),
};
schemas.update = schemas.create.partial();

export const list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25 });
  const filter = {};
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  const [discounts, total] = await Promise.all([
    Discount.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Discount.countDocuments(filter),
  ]);
  return ok(res, discounts.map((d) => d.toPublic()), buildMeta({ page, limit, total }));
});

export const detail = asyncHandler(async (req, res) => {
  const discount = await Discount.findById(req.params.id);
  if (!discount) throw ApiError.notFound('That discount does not exist.');
  return ok(res, discount.toPublic());
});

export const create = asyncHandler(async (req, res) => {
  const code = req.body.code.toUpperCase();
  if (await Discount.exists({ code })) throw ApiError.conflict('That code already exists.');
  if (req.body.type === 'percentage' && req.body.value > 100) {
    throw ApiError.validation('A percentage discount cannot exceed 100.', [{ field: 'value', message: 'Maximum is 100' }]);
  }
  const discount = await Discount.create({ ...req.body, code });
  await record(req, 'discount.created', 'discount', discount._id, { code });
  return created(res, discount.toPublic());
});

export const update = asyncHandler(async (req, res) => {
  const discount = await Discount.findById(req.params.id);
  if (!discount) throw ApiError.notFound('That discount does not exist.');
  Object.entries(req.body).forEach(([key, value]) => {
    if (value !== undefined) discount[key] = key === 'code' ? String(value).toUpperCase() : value;
  });
  await discount.save();
  await record(req, 'discount.updated', 'discount', discount._id, req.body);
  return ok(res, discount.toPublic());
});

export const remove = asyncHandler(async (req, res) => {
  const discount = await Discount.findByIdAndDelete(req.params.id);
  if (!discount) throw ApiError.notFound('That discount does not exist.');
  await record(req, 'discount.deleted', 'discount', req.params.id, { code: discount.code });
  return ok(res, { deleted: true, id: req.params.id });
});

export default { schemas, list, detail, create, update, remove };
