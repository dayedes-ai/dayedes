import Order from '../../models/Order.js';
import User from '../../models/User.js';
import asyncHandler from '../../middleware/asyncHandler.js';
import { ok } from '../../utils/apiResponse.js';
import { serializeOrder } from '../../services/order.service.js';
import { countLowStock } from '../../services/inventory.service.js';
import { REVENUE_STATUSES, ROLES, USER_STATUS } from '../../config/constants.js';

const DAY = 24 * 60 * 60 * 1000;

const RANGES = {
  '7d': { days: 7, unit: 'day' },
  '30d': { days: 30, unit: 'day' },
  '90d': { days: 90, unit: 'week' },
  '12m': { days: 365, unit: 'month' },
};

const delta = (current, previous) => {
  if (!previous) return current ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
};

export const dashboard = asyncHandler(async (req, res) => {
  const range = RANGES[req.query.range] || RANGES['30d'];
  const to = new Date();
  const from = new Date(to.getTime() - range.days * DAY);
  const previousFrom = new Date(from.getTime() - range.days * DAY);

  const revenueMatch = (start, end) => ({ status: { $in: REVENUE_STATUSES }, placedAt: { $gte: start, $lte: end } });

  const [current, previous, series, topProducts, recentOrders, statusBreakdown, pendingApprovals, newCustomers, previousCustomers, lowStock] =
    await Promise.all([
      Order.aggregate([
        { $match: revenueMatch(from, to) },
        { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: revenueMatch(previousFrom, from) },
        { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: revenueMatch(from, to) },
        {
          $group: {
            _id: { $dateTrunc: { date: '$placedAt', unit: range.unit } },
            revenue: { $sum: '$total' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        { $match: revenueMatch(from, to) },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            title: { $first: '$items.title' },
            thumbnail: { $first: '$items.thumbnail' },
            unitsSold: { $sum: '$items.quantity' },
            revenue: { $sum: '$items.lineTotal' },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 8 },
      ]),
      Order.find().sort({ placedAt: -1 }).limit(8),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      User.countDocuments({ role: ROLES.CUSTOMER, status: USER_STATUS.PENDING }),
      User.countDocuments({ role: ROLES.CUSTOMER, createdAt: { $gte: from, $lte: to } }),
      User.countDocuments({ role: ROLES.CUSTOMER, createdAt: { $gte: previousFrom, $lt: from } }),
      countLowStock(),
    ]);

  const now = current[0] || { revenue: 0, orders: 0 };
  const prev = previous[0] || { revenue: 0, orders: 0 };
  const aov = now.orders ? Math.round(now.revenue / now.orders) : 0;
  const prevAov = prev.orders ? Math.round(prev.revenue / prev.orders) : 0;

  return ok(res, {
    range: req.query.range || '30d',
    kpis: {
      revenue: { value: now.revenue, deltaPct: delta(now.revenue, prev.revenue) },
      orders: { value: now.orders, deltaPct: delta(now.orders, prev.orders) },
      aov: { value: aov, deltaPct: delta(aov, prevAov) },
      newCustomers: { value: newCustomers, deltaPct: delta(newCustomers, previousCustomers) },
      pendingApprovals,
      lowStock,
    },
    revenueSeries: series.map((s) => ({
      date: s._id instanceof Date ? s._id.toISOString().slice(0, 10) : String(s._id),
      revenue: s.revenue,
      orders: s.orders,
    })),
    topProducts: topProducts.map((p) => ({
      id: String(p._id),
      title: p.title,
      thumbnail: p.thumbnail || '',
      unitsSold: p.unitsSold,
      revenue: p.revenue,
    })),
    recentOrders: recentOrders.map(serializeOrder),
    statusBreakdown: statusBreakdown.map((s) => ({ status: s._id, count: s.count })),
  });
});

export default { dashboard };
