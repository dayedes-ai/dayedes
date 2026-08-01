import { z } from 'zod';
import User from '../../models/User.js';
import asyncHandler from '../../middleware/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { ok, created } from '../../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import { record } from '../../services/activity.service.js';
import { revokeAllForUser } from '../../services/auth.service.js';
import { PERMISSIONS, PERMISSION_KEYS, ROLES, STAFF_ROLES, USER_STATUS } from '../../config/constants.js';

export const schemas = {
  create: z.object({
    firstName: z.string().min(1).max(80),
    lastName: z.string().max(80).optional().default(''),
    email: z.string().email(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    role: z.enum(STAFF_ROLES),
    permissions: z.array(z.enum(PERMISSION_KEYS)).optional().default([]),
    phone: z.string().max(30).optional().default(''),
  }),
  update: z.object({
    firstName: z.string().min(1).max(80).optional(),
    lastName: z.string().max(80).optional(),
    role: z.enum(STAFF_ROLES).optional(),
    permissions: z.array(z.enum(PERMISSION_KEYS)).optional(),
    phone: z.string().max(30).optional(),
    password: z.string().min(8).optional(),
    status: z.enum(['approved', 'suspended']).optional(),
  }),
};

export const list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25 });
  const filter = { role: { $in: STAFF_ROLES } };
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return ok(res, users.map((u) => u.toPublic()), buildMeta({ page, limit, total }));
});

export const create = asyncHandler(async (req, res) => {
  if (await User.exists({ email: req.body.email })) throw ApiError.conflict('An account with that email already exists.');
  if (req.body.role === ROLES.SUPERADMIN && req.user.role !== ROLES.SUPERADMIN) {
    throw ApiError.forbidden('Only a superadmin can create another superadmin.');
  }
  const user = new User({
    firstName: req.body.firstName,
    lastName: req.body.lastName,
    email: req.body.email,
    phone: req.body.phone,
    role: req.body.role,
    permissions: req.body.permissions,
    status: USER_STATUS.APPROVED,
    approvedAt: new Date(),
  });
  await user.setPassword(req.body.password);
  await user.save();
  await record(req, 'user.created', 'user', user._id, { role: user.role, permissions: user.permissions });
  return created(res, user.toPublic());
});

export const update = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('+passwordHash');
  if (!user) throw ApiError.notFound('That account does not exist.');
  if (user.role === ROLES.SUPERADMIN && req.user.role !== ROLES.SUPERADMIN) {
    throw ApiError.forbidden('Only a superadmin can edit a superadmin.');
  }
  if (req.body.role === ROLES.SUPERADMIN && req.user.role !== ROLES.SUPERADMIN) {
    throw ApiError.forbidden('Only a superadmin can grant superadmin.');
  }
  ['firstName', 'lastName', 'role', 'permissions', 'phone', 'status'].forEach((key) => {
    if (req.body[key] !== undefined) user[key] = req.body[key];
  });
  if (req.body.password) {
    await user.setPassword(req.body.password);
    await revokeAllForUser(user._id);
  }
  await user.save();
  await record(req, 'user.updated', 'user', user._id, { fields: Object.keys(req.body) });
  return ok(res, user.toPublic());
});

export const remove = asyncHandler(async (req, res) => {
  if (String(req.user._id) === String(req.params.id)) throw ApiError.validation('You cannot delete your own account.');
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('That account does not exist.');
  if (user.role === ROLES.SUPERADMIN && req.user.role !== ROLES.SUPERADMIN) {
    throw ApiError.forbidden('Only a superadmin can remove a superadmin.');
  }
  await user.deleteOne();
  await revokeAllForUser(user._id);
  await record(req, 'user.deleted', 'user', req.params.id, { email: user.email });
  return ok(res, { deleted: true, id: req.params.id });
});

export const roles = asyncHandler(async (_req, res) =>
  ok(res, {
    roles: STAFF_ROLES.map((role) => ({
      key: role,
      label: role.charAt(0).toUpperCase() + role.slice(1),
      implicitAll: [ROLES.ADMIN, ROLES.SUPERADMIN].includes(role),
    })),
    permissions: PERMISSIONS,
  }),
);

export default { schemas, list, create, update, remove, roles };
