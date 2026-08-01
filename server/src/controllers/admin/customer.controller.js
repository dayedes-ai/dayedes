import { z } from 'zod';
import User from '../../models/User.js';
import Order from '../../models/Order.js';
import asyncHandler from '../../middleware/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { ok } from '../../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import { escapeRegex } from '../../utils/sanitize.js';
import { serializeOrder } from '../../services/order.service.js';
import { sendMail, templates } from '../../services/mail.service.js';
import { record } from '../../services/activity.service.js';
import { revokeAllForUser } from '../../services/auth.service.js';
import { ROLES, USER_STATUS, USER_STATUS_VALUES, REVENUE_STATUSES } from '../../config/constants.js';

export const schemas = {
  approve: z.object({ note: z.string().max(500).optional().default('') }).optional().default({}),
  reject: z.object({ reason: z.string().min(1, 'Give a reason so the applicant knows why').max(500) }),
  suspend: z.object({ reason: z.string().max(500).optional().default('') }).optional().default({}),
  bulkApprove: z.object({ ids: z.array(z.string()).min(1, 'Select at least one applicant') }),
  patch: z.object({
    tags: z.array(z.string().max(40)).optional(),
    internalNotes: z.string().max(4000).optional(),
    customerGroup: z.string().max(60).optional(),
    status: z.enum(USER_STATUS_VALUES).optional(),
  }),
};

export const list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25 });
  const filter = { role: ROLES.CUSTOMER };
  if (req.query.status && USER_STATUS_VALUES.includes(req.query.status)) filter.status = req.query.status;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { company: rx }, { phone: rx }];
  }
  const [customers, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  const ids = customers.map((c) => c._id);
  const stats = await Order.aggregate([
    { $match: { userId: { $in: ids }, status: { $in: REVENUE_STATUSES } } },
    { $group: { _id: '$userId', orders: { $sum: 1 }, lifetimeValue: { $sum: '$total' }, lastOrderAt: { $max: '$placedAt' } } },
  ]);
  const statsById = new Map(stats.map((s) => [String(s._id), s]));

  return ok(
    res,
    customers.map((c) => ({
      ...c.toPublic(),
      reason: c.reason || '',
      tags: c.tags || [],
      customerGroup: c.customerGroup || 'retail',
      orders: statsById.get(String(c._id))?.orders || 0,
      lifetimeValue: statsById.get(String(c._id))?.lifetimeValue || 0,
      lastOrderAt: statsById.get(String(c._id))?.lastOrderAt || null,
    })),
    buildMeta({ page, limit, total }),
  );
});

export const detail = asyncHandler(async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) throw ApiError.notFound('That customer does not exist.');
  const orders = await Order.find({ userId: customer._id }).sort({ placedAt: -1 }).limit(50);
  const paid = orders.filter((o) => REVENUE_STATUSES.includes(o.status));
  const lifetimeValue = paid.reduce((acc, o) => acc + o.total, 0);
  return ok(res, {
    customer: {
      ...customer.toPublic(),
      reason: customer.reason || '',
      tags: customer.tags || [],
      internalNotes: customer.internalNotes || '',
      customerGroup: customer.customerGroup || 'retail',
    },
    orders: orders.map(serializeOrder),
    stats: {
      orders: paid.length,
      lifetimeValue,
      aov: paid.length ? Math.round(lifetimeValue / paid.length) : 0,
      lastOrderAt: orders[0]?.placedAt || null,
      firstOrderAt: orders.length ? orders[orders.length - 1].placedAt : null,
    },
  });
});

const setStatus = async (req, customer, status, extra = {}) => {
  customer.status = status;
  if (status === USER_STATUS.APPROVED) {
    customer.approvedAt = new Date();
    customer.approvedBy = req.user._id;
    customer.rejectionReason = null;
  }
  if (status === USER_STATUS.REJECTED) customer.rejectionReason = extra.reason || 'Application not approved';
  await customer.save();
  if ([USER_STATUS.REJECTED, USER_STATUS.SUSPENDED].includes(status)) await revokeAllForUser(customer._id);
  await record(req, `customer.${status}`, 'user', customer._id, extra);
};

export const approve = asyncHandler(async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) throw ApiError.notFound('That customer does not exist.');
  await setStatus(req, customer, USER_STATUS.APPROVED, { note: req.body?.note });
  await sendMail({ to: customer.email, ...templates.accountApproved(customer) }).catch(() => {});
  return ok(res, customer.toPublic());
});

export const reject = asyncHandler(async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) throw ApiError.notFound('That customer does not exist.');
  await setStatus(req, customer, USER_STATUS.REJECTED, { reason: req.body.reason });
  await sendMail({ to: customer.email, ...templates.accountRejected(customer, req.body.reason) }).catch(() => {});
  return ok(res, customer.toPublic());
});

export const suspend = asyncHandler(async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) throw ApiError.notFound('That customer does not exist.');
  await setStatus(req, customer, USER_STATUS.SUSPENDED, { reason: req.body?.reason });
  return ok(res, customer.toPublic());
});

export const reinstate = asyncHandler(async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) throw ApiError.notFound('That customer does not exist.');
  await setStatus(req, customer, USER_STATUS.APPROVED);
  return ok(res, customer.toPublic());
});

export const bulkApprove = asyncHandler(async (req, res) => {
  const customers = await User.find({ _id: { $in: req.body.ids }, role: ROLES.CUSTOMER });
  for (const customer of customers) {
    // eslint-disable-next-line no-await-in-loop
    await setStatus(req, customer, USER_STATUS.APPROVED);
    // eslint-disable-next-line no-await-in-loop
    await sendMail({ to: customer.email, ...templates.accountApproved(customer) }).catch(() => {});
  }
  return ok(res, { approved: customers.length, ids: customers.map((c) => String(c._id)) });
});

export const patch = asyncHandler(async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) throw ApiError.notFound('That customer does not exist.');
  if (req.body.tags !== undefined) customer.tags = req.body.tags;
  if (req.body.internalNotes !== undefined) customer.internalNotes = req.body.internalNotes;
  if (req.body.customerGroup !== undefined) customer.customerGroup = req.body.customerGroup;
  if (req.body.status !== undefined) customer.status = req.body.status;
  await customer.save();
  await record(req, 'customer.updated', 'user', customer._id, req.body);
  return ok(res, customer.toPublic());
});

export default { schemas, list, detail, approve, reject, suspend, reinstate, bulkApprove, patch };
