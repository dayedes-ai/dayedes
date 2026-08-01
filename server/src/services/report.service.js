import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Cart from '../models/Cart.js';
import Discount from '../models/Discount.js';
import { REVENUE_STATUSES, ROLES } from '../config/constants.js';

/**
 * Reports are data-driven. Every report is one entry in REPORT_DEFINITIONS:
 *   { label, description, groupBy, columns, builder(params) }
 * `GET /api/admin/reports` serialises this registry, which is what drives the
 * modular reports UI — adding a report means adding one entry here, nothing else.
 */

const DAY = 24 * 60 * 60 * 1000;

export function parseRange({ from, to, groupBy } = {}) {
  const end = to ? new Date(to) : new Date();
  end.setHours(23, 59, 59, 999);
  const start = from ? new Date(from) : new Date(end.getTime() - 29 * DAY);
  start.setHours(0, 0, 0, 0);
  const allowed = ['day', 'week', 'month'];
  return { from: start, to: end, groupBy: allowed.includes(groupBy) ? groupBy : 'day' };
}

/** Mongo date-bucket expression for a groupBy unit. */
const bucket = (field, groupBy) => ({
  $dateTrunc: { date: `$${field}`, unit: groupBy === 'week' ? 'week' : groupBy === 'month' ? 'month' : 'day' },
});

const isoDate = (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? ''));

const money = (key, label) => ({ key, label, type: 'money' });
const number = (key, label) => ({ key, label, type: 'number' });
const text = (key, label) => ({ key, label, type: 'text' });
const date = (key, label) => ({ key, label, type: 'date' });
const percent = (key, label) => ({ key, label, type: 'percent' });

const revenueMatch = (from, to) => ({
  status: { $in: REVENUE_STATUSES },
  placedAt: { $gte: from, $lte: to },
});

export const REPORT_DEFINITIONS = {
  sales: {
    label: 'Sales',
    description: 'Revenue, orders and average order value over time.',
    groupBy: true,
    columns: [
      date('date', 'Date'),
      number('orders', 'Orders'),
      number('units', 'Units'),
      money('grossSales', 'Gross sales'),
      money('discounts', 'Discounts'),
      money('shipping', 'Shipping'),
      money('tax', 'Tax'),
      money('netSales', 'Net sales'),
      money('aov', 'Average order value'),
    ],
    async builder({ from, to, groupBy }) {
      const rows = await Order.aggregate([
        { $match: revenueMatch(from, to) },
        {
          $group: {
            _id: bucket('placedAt', groupBy),
            orders: { $sum: 1 },
            units: { $sum: { $sum: '$items.quantity' } },
            grossSales: { $sum: '$subtotal' },
            discounts: { $sum: '$discountTotal' },
            shipping: { $sum: '$shippingTotal' },
            tax: { $sum: '$taxTotal' },
            netSales: { $sum: '$total' },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            date: '$_id',
            orders: 1,
            units: 1,
            grossSales: 1,
            discounts: 1,
            shipping: 1,
            tax: 1,
            netSales: 1,
            aov: { $cond: [{ $gt: ['$orders', 0] }, { $round: [{ $divide: ['$netSales', '$orders'] }, 0] }, 0] },
          },
        },
      ]);

      const mapped = rows.map((r) => ({ ...r, date: isoDate(r.date) }));
      const totals = mapped.reduce(
        (acc, r) => ({
          orders: acc.orders + r.orders,
          units: acc.units + r.units,
          grossSales: acc.grossSales + r.grossSales,
          discounts: acc.discounts + r.discounts,
          shipping: acc.shipping + r.shipping,
          tax: acc.tax + r.tax,
          netSales: acc.netSales + r.netSales,
        }),
        { orders: 0, units: 0, grossSales: 0, discounts: 0, shipping: 0, tax: 0, netSales: 0 },
      );
      totals.aov = totals.orders ? Math.round(totals.netSales / totals.orders) : 0;
      return { rows: mapped, totals, series: mapped.map((r) => ({ date: r.date, revenue: r.netSales, orders: r.orders })) };
    },
  },

  products: {
    label: 'Product performance',
    description: 'Units sold, revenue and order count per product.',
    groupBy: false,
    columns: [
      text('title', 'Product'),
      text('sku', 'Primary SKU'),
      number('unitsSold', 'Units sold'),
      number('orders', 'Orders'),
      money('revenue', 'Revenue'),
      money('averagePrice', 'Average price'),
    ],
    async builder({ from, to }) {
      const rows = await Order.aggregate([
        { $match: revenueMatch(from, to) },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            title: { $first: '$items.title' },
            sku: { $first: '$items.sku' },
            thumbnail: { $first: '$items.thumbnail' },
            unitsSold: { $sum: '$items.quantity' },
            revenue: { $sum: '$items.lineTotal' },
            orders: { $addToSet: '$_id' },
          },
        },
        {
          $project: {
            _id: 0,
            productId: { $toString: '$_id' },
            title: 1,
            sku: 1,
            thumbnail: 1,
            unitsSold: 1,
            revenue: 1,
            orders: { $size: '$orders' },
            averagePrice: { $cond: [{ $gt: ['$unitsSold', 0] }, { $round: [{ $divide: ['$revenue', '$unitsSold'] }, 0] }, 0] },
          },
        },
        { $sort: { revenue: -1 } },
      ]);
      const totals = rows.reduce(
        (acc, r) => ({ unitsSold: acc.unitsSold + r.unitsSold, revenue: acc.revenue + r.revenue, orders: acc.orders + r.orders }),
        { unitsSold: 0, revenue: 0, orders: 0 },
      );
      return { rows, totals, series: rows.slice(0, 10).map((r) => ({ label: r.title, value: r.revenue })) };
    },
  },

  inventory: {
    label: 'Inventory valuation',
    description: 'Stock on hand and retail value for every variant.',
    groupBy: false,
    columns: [
      text('productTitle', 'Product'),
      text('sku', 'SKU'),
      text('variantTitle', 'Variant'),
      number('inventoryQuantity', 'On hand'),
      number('lowStockThreshold', 'Low-stock at'),
      money('price', 'Price'),
      money('stockValue', 'Stock value'),
      text('status', 'Status'),
    ],
    async builder() {
      const rows = await Product.aggregate([
        { $unwind: '$variants' },
        {
          $project: {
            _id: 0,
            productId: { $toString: '$_id' },
            productTitle: '$title',
            sku: '$variants.sku',
            variantTitle: '$variants.title',
            inventoryQuantity: { $ifNull: ['$variants.inventoryQuantity', 0] },
            lowStockThreshold: { $ifNull: ['$variants.lowStockThreshold', 0] },
            price: '$variants.price',
            stockValue: { $multiply: [{ $ifNull: ['$variants.inventoryQuantity', 0] }, '$variants.price'] },
            status: {
              $switch: {
                branches: [
                  { case: { $lte: [{ $ifNull: ['$variants.inventoryQuantity', 0] }, 0] }, then: 'out_of_stock' },
                  {
                    case: { $lte: [{ $ifNull: ['$variants.inventoryQuantity', 0] }, { $ifNull: ['$variants.lowStockThreshold', 0] }] },
                    then: 'low_stock',
                  },
                ],
                default: 'in_stock',
              },
            },
          },
        },
        { $sort: { stockValue: -1 } },
      ]);
      const totals = rows.reduce(
        (acc, r) => ({ inventoryQuantity: acc.inventoryQuantity + r.inventoryQuantity, stockValue: acc.stockValue + r.stockValue }),
        { inventoryQuantity: 0, stockValue: 0 },
      );
      return { rows, totals, series: [] };
    },
  },

  customers: {
    label: 'Customers',
    description: 'New registrations, spend and lifetime value.',
    groupBy: true,
    columns: [
      text('name', 'Customer'),
      text('email', 'Email'),
      text('status', 'Status'),
      number('orders', 'Orders'),
      money('lifetimeValue', 'Lifetime value'),
      money('aov', 'Average order value'),
      date('lastOrderAt', 'Last order'),
      date('createdAt', 'Registered'),
    ],
    async builder({ from, to, groupBy }) {
      const [spend, customers, signups] = await Promise.all([
        Order.aggregate([
          { $match: { status: { $in: REVENUE_STATUSES } } },
          { $group: { _id: '$userId', orders: { $sum: 1 }, lifetimeValue: { $sum: '$total' }, lastOrderAt: { $max: '$placedAt' } } },
        ]),
        User.find({ role: ROLES.CUSTOMER }).select('firstName lastName email status createdAt'),
        User.aggregate([
          { $match: { role: ROLES.CUSTOMER, createdAt: { $gte: from, $lte: to } } },
          { $group: { _id: bucket('createdAt', groupBy), count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ]),
      ]);
      const spendById = new Map(spend.map((s) => [String(s._id), s]));
      const rows = customers
        .map((c) => {
          const stats = spendById.get(String(c._id));
          const orders = stats?.orders || 0;
          const lifetimeValue = stats?.lifetimeValue || 0;
          return {
            customerId: String(c._id),
            name: [c.firstName, c.lastName].filter(Boolean).join(' '),
            email: c.email,
            status: c.status,
            orders,
            lifetimeValue,
            aov: orders ? Math.round(lifetimeValue / orders) : 0,
            lastOrderAt: stats?.lastOrderAt ? isoDate(stats.lastOrderAt) : '',
            createdAt: isoDate(c.createdAt),
          };
        })
        .sort((a, b) => b.lifetimeValue - a.lifetimeValue);

      const totals = rows.reduce(
        (acc, r) => ({ customers: acc.customers + 1, orders: acc.orders + r.orders, lifetimeValue: acc.lifetimeValue + r.lifetimeValue }),
        { customers: 0, orders: 0, lifetimeValue: 0 },
      );
      totals.newInRange = signups.reduce((acc, s) => acc + s.count, 0);
      return { rows, totals, series: signups.map((s) => ({ date: isoDate(s._id), value: s.count })) };
    },
  },

  discounts: {
    label: 'Discounts',
    description: 'Redemptions and the revenue each code influenced.',
    groupBy: false,
    columns: [
      text('code', 'Code'),
      text('type', 'Type'),
      number('redemptions', 'Redemptions'),
      money('discountTotal', 'Discount given'),
      money('revenue', 'Revenue influenced'),
      number('usageLimit', 'Usage limit'),
      text('isActive', 'Active'),
    ],
    async builder({ from, to }) {
      const [usage, discounts] = await Promise.all([
        Order.aggregate([
          { $match: { ...revenueMatch(from, to), 'discount.code': { $ne: null } } },
          {
            $group: {
              _id: '$discount.code',
              redemptions: { $sum: 1 },
              discountTotal: { $sum: '$discountTotal' },
              revenue: { $sum: '$total' },
            },
          },
        ]),
        Discount.find(),
      ]);
      const usageByCode = new Map(usage.map((u) => [u._id, u]));
      const rows = discounts
        .map((d) => {
          const stats = usageByCode.get(d.code);
          return {
            code: d.code,
            type: d.type,
            redemptions: stats?.redemptions ?? 0,
            discountTotal: stats?.discountTotal ?? 0,
            revenue: stats?.revenue ?? 0,
            usageLimit: d.usageLimit ?? 0,
            isActive: d.isActive ? 'yes' : 'no',
          };
        })
        .sort((a, b) => b.redemptions - a.redemptions);
      const totals = rows.reduce(
        (acc, r) => ({
          redemptions: acc.redemptions + r.redemptions,
          discountTotal: acc.discountTotal + r.discountTotal,
          revenue: acc.revenue + r.revenue,
        }),
        { redemptions: 0, discountTotal: 0, revenue: 0 },
      );
      return { rows, totals, series: rows.slice(0, 10).map((r) => ({ label: r.code, value: r.discountTotal })) };
    },
  },

  taxes: {
    label: 'Tax',
    description: 'GST collected per period, with the taxable base.',
    groupBy: true,
    columns: [
      date('date', 'Date'),
      number('orders', 'Orders'),
      money('taxableBase', 'Taxable base'),
      percent('rate', 'Rate %'),
      money('tax', 'Tax collected'),
      money('total', 'Gross total'),
    ],
    async builder({ from, to, groupBy }) {
      const rows = await Order.aggregate([
        { $match: revenueMatch(from, to) },
        {
          $group: {
            _id: bucket('placedAt', groupBy),
            orders: { $sum: 1 },
            taxableBase: { $sum: { $subtract: ['$subtotal', '$discountTotal'] } },
            tax: { $sum: '$taxTotal' },
            total: { $sum: '$total' },
            rate: { $avg: '$taxRatePercent' },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: '$_id', orders: 1, taxableBase: 1, tax: 1, total: 1, rate: { $round: ['$rate', 2] } } },
      ]);
      const mapped = rows.map((r) => ({ ...r, date: isoDate(r.date) }));
      const totals = mapped.reduce(
        (acc, r) => ({
          orders: acc.orders + r.orders,
          taxableBase: acc.taxableBase + r.taxableBase,
          tax: acc.tax + r.tax,
          total: acc.total + r.total,
        }),
        { orders: 0, taxableBase: 0, tax: 0, total: 0 },
      );
      return { rows: mapped, totals, series: mapped.map((r) => ({ date: r.date, value: r.tax })) };
    },
  },

  'abandoned-carts': {
    label: 'Abandoned bags',
    description: 'Active bags with items that have not been checked out.',
    groupBy: false,
    columns: [
      text('customer', 'Customer'),
      text('email', 'Email'),
      number('items', 'Items'),
      money('value', 'Bag value'),
      date('updatedAt', 'Last activity'),
      number('ageHours', 'Age (hours)'),
    ],
    async builder({ from, to }) {
      const carts = await Cart.find({
        status: 'active',
        'items.0': { $exists: true },
        updatedAt: { $gte: from, $lte: to },
      }).populate('userId', 'firstName lastName email');

      const productIds = [...new Set(carts.flatMap((c) => c.items.map((i) => String(i.productId))))];
      const products = productIds.length ? await Product.find({ _id: { $in: productIds } }).select('variants') : [];
      const priceByVariant = new Map();
      for (const p of products) for (const v of p.variants) priceByVariant.set(String(v._id), v.price);

      const rows = carts
        .map((cart) => {
          const value = cart.items.reduce((acc, i) => acc + (priceByVariant.get(String(i.variantId)) || 0) * i.quantity, 0);
          return {
            cartId: String(cart._id),
            customer: cart.userId ? [cart.userId.firstName, cart.userId.lastName].filter(Boolean).join(' ') : 'Guest',
            email: cart.userId?.email || '',
            items: cart.items.reduce((acc, i) => acc + i.quantity, 0),
            value,
            updatedAt: isoDate(cart.updatedAt),
            ageHours: Math.round((Date.now() - cart.updatedAt.getTime()) / 3600000),
          };
        })
        .sort((a, b) => b.value - a.value);

      const totals = rows.reduce((acc, r) => ({ carts: acc.carts + 1, value: acc.value + r.value }), { carts: 0, value: 0 });
      return { rows, totals, series: [] };
    },
  },

  'low-stock': {
    label: 'Low stock',
    description: 'Every variant at or below its low-stock threshold.',
    groupBy: false,
    columns: [
      text('productTitle', 'Product'),
      text('sku', 'SKU'),
      text('variantTitle', 'Variant'),
      number('inventoryQuantity', 'On hand'),
      number('lowStockThreshold', 'Threshold'),
      number('incoming', 'Incoming'),
      text('status', 'Status'),
    ],
    async builder() {
      const rows = await Product.aggregate([
        { $unwind: '$variants' },
        {
          $match: {
            $expr: { $lte: [{ $ifNull: ['$variants.inventoryQuantity', 0] }, { $ifNull: ['$variants.lowStockThreshold', 0] }] },
          },
        },
        {
          $project: {
            _id: 0,
            productId: { $toString: '$_id' },
            productTitle: '$title',
            sku: '$variants.sku',
            variantTitle: '$variants.title',
            inventoryQuantity: { $ifNull: ['$variants.inventoryQuantity', 0] },
            lowStockThreshold: { $ifNull: ['$variants.lowStockThreshold', 0] },
            incoming: { $ifNull: ['$variants.incoming', 0] },
            status: {
              $cond: [{ $lte: [{ $ifNull: ['$variants.inventoryQuantity', 0] }, 0] }, 'out_of_stock', 'low_stock'],
            },
          },
        },
        { $sort: { inventoryQuantity: 1 } },
      ]);
      return {
        rows,
        totals: { variants: rows.length, outOfStock: rows.filter((r) => r.status === 'out_of_stock').length },
        series: [],
      };
    },
  },

  approvals: {
    label: 'Registrations & approvals',
    description: 'Account applications, their outcome and how long review took.',
    groupBy: true,
    columns: [
      text('name', 'Applicant'),
      text('email', 'Email'),
      text('company', 'Company'),
      text('status', 'Status'),
      date('createdAt', 'Applied'),
      date('approvedAt', 'Reviewed'),
      number('hoursToDecision', 'Hours to decision'),
    ],
    async builder({ from, to, groupBy }) {
      const [users, series] = await Promise.all([
        User.find({ role: ROLES.CUSTOMER, createdAt: { $gte: from, $lte: to } })
          .select('firstName lastName email company status createdAt approvedAt')
          .sort({ createdAt: -1 }),
        User.aggregate([
          { $match: { role: ROLES.CUSTOMER, createdAt: { $gte: from, $lte: to } } },
          { $group: { _id: { period: bucket('createdAt', groupBy), status: '$status' }, count: { $sum: 1 } } },
          { $sort: { '_id.period': 1 } },
        ]),
      ]);

      const rows = users.map((u) => ({
        userId: String(u._id),
        name: [u.firstName, u.lastName].filter(Boolean).join(' '),
        email: u.email,
        company: u.company || '',
        status: u.status,
        createdAt: isoDate(u.createdAt),
        approvedAt: u.approvedAt ? isoDate(u.approvedAt) : '',
        hoursToDecision: u.approvedAt ? Math.round((u.approvedAt.getTime() - u.createdAt.getTime()) / 3600000) : 0,
      }));

      const totals = rows.reduce(
        (acc, r) => {
          acc.total += 1;
          acc[r.status] = (acc[r.status] || 0) + 1;
          return acc;
        },
        { total: 0, pending: 0, approved: 0, rejected: 0, suspended: 0 },
      );

      return {
        rows,
        totals,
        series: series.map((s) => ({ date: isoDate(s._id.period), status: s._id.status, value: s.count })),
      };
    },
  },
};

export const listReportDefinitions = () =>
  Object.entries(REPORT_DEFINITIONS).map(([key, def]) => ({
    key,
    label: def.label,
    description: def.description,
    groupBy: Boolean(def.groupBy),
    columns: def.columns,
  }));

export async function runReport(key, params = {}) {
  const definition = REPORT_DEFINITIONS[key];
  if (!definition) return null;
  const range = parseRange(params);
  const { rows, totals, series } = await definition.builder({ ...range, ...params });
  return {
    report: key,
    label: definition.label,
    description: definition.description,
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    groupBy: definition.groupBy ? range.groupBy : null,
    columns: definition.columns,
    rows,
    totals,
    series: series || [],
  };
}

export default { REPORT_DEFINITIONS, listReportDefinitions, runReport, parseRange };
