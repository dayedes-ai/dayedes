import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import { paiseToRupees } from './import.service.js';
import { ROLES } from '../config/constants.js';

/**
 * Exports mirror the import templates exactly, so a file can be exported,
 * edited in a spreadsheet and imported straight back.
 */
export const EXPORT_DEFINITIONS = {
  products: {
    filename: 'dayedes-products',
    columns: [
      'handle', 'title', 'subtitle', 'description', 'category', 'collections', 'status', 'tags',
      'material', 'care_instructions', 'fit_notes', 'option1_name', 'option1_value', 'option2_name',
      'option2_value', 'sku', 'price', 'compare_at_price', 'inventory_quantity', 'low_stock_threshold',
      'weight_grams', 'barcode', 'image_urls', 'seo_title', 'seo_description',
    ].map((key) => ({ key, label: key })),
    rows: async () => {
      const [products, categories, collections] = await Promise.all([
        Product.find().sort({ title: 1 }),
        Category.find().select('slug'),
        Collection.find().select('slug'),
      ]);
      const categoryById = new Map(categories.map((c) => [String(c._id), c.slug]));
      const collectionById = new Map(collections.map((c) => [String(c._id), c.slug]));

      const rows = [];
      for (const product of products) {
        const imageUrls = (product.images || []).map((i) => i.url).join('|');
        product.variants.forEach((variant, index) => {
          const optionEntries = Object.entries(variant.options || {});
          const head = index === 0;
          rows.push({
            handle: product.handle || product.slug,
            title: head ? product.title : '',
            subtitle: head ? product.subtitle : '',
            description: head ? product.description : '',
            category: head ? categoryById.get(String(product.category)) || '' : '',
            collections: head ? (product.collections || []).map((c) => collectionById.get(String(c)) || '').filter(Boolean).join('|') : '',
            status: head ? product.status : '',
            tags: head ? (product.tags || []).join('|') : '',
            material: head ? product.material : '',
            care_instructions: head ? product.careInstructions : '',
            fit_notes: head ? product.fitNotes : '',
            option1_name: optionEntries[0]?.[0] || '',
            option1_value: optionEntries[0]?.[1] || '',
            option2_name: optionEntries[1]?.[0] || '',
            option2_value: optionEntries[1]?.[1] || '',
            sku: variant.sku,
            price: paiseToRupees(variant.price),
            compare_at_price: variant.compareAtPrice ? paiseToRupees(variant.compareAtPrice) : '',
            inventory_quantity: variant.inventoryQuantity ?? 0,
            low_stock_threshold: variant.lowStockThreshold ?? 0,
            weight_grams: variant.weightGrams ?? 0,
            barcode: variant.barcode || '',
            image_urls: head ? imageUrls : '',
            seo_title: head ? product.seo?.title || '' : '',
            seo_description: head ? product.seo?.description || '' : '',
          });
        });
      }
      return rows;
    },
  },

  inventory: {
    filename: 'dayedes-inventory',
    columns: [
      { key: 'sku', label: 'sku' },
      { key: 'inventory_quantity', label: 'inventory_quantity' },
      { key: 'low_stock_threshold', label: 'low_stock_threshold' },
      { key: 'allow_backorder', label: 'allow_backorder' },
      { key: 'product_title', label: 'product_title' },
      { key: 'variant_title', label: 'variant_title' },
    ],
    rows: async () => {
      const products = await Product.find().select('title variants').sort({ title: 1 });
      const rows = [];
      for (const product of products) {
        for (const variant of product.variants) {
          rows.push({
            sku: variant.sku,
            inventory_quantity: variant.inventoryQuantity ?? 0,
            low_stock_threshold: variant.lowStockThreshold ?? 0,
            allow_backorder: variant.allowBackorder ? 'true' : 'false',
            product_title: product.title,
            variant_title: variant.title || '',
          });
        }
      }
      return rows;
    },
  },

  orders: {
    filename: 'dayedes-orders',
    columns: [
      'order_number', 'placed_at', 'email', 'status', 'payment_status', 'fulfillment_status',
      'payment_method', 'items', 'subtotal', 'discount_total', 'shipping_total', 'tax_total', 'total',
      'currency', 'city', 'state', 'postal_code', 'tracking_number',
    ].map((key) => ({ key, label: key })),
    rows: async (params = {}) => {
      const filter = {};
      if (params.from || params.to) {
        filter.placedAt = {};
        if (params.from) filter.placedAt.$gte = new Date(params.from);
        if (params.to) filter.placedAt.$lte = new Date(params.to);
      }
      if (params.status) filter.status = params.status;
      const orders = await Order.find(filter).sort({ placedAt: -1 });
      return orders.map((o) => ({
        order_number: o.orderNumber,
        placed_at: o.placedAt?.toISOString() || '',
        email: o.email,
        status: o.status,
        payment_status: o.paymentStatus,
        fulfillment_status: o.fulfillmentStatus,
        payment_method: o.paymentMethod,
        items: (o.items || []).map((i) => `${i.sku} x${i.quantity}`).join(' | '),
        subtotal: paiseToRupees(o.subtotal),
        discount_total: paiseToRupees(o.discountTotal || 0),
        shipping_total: paiseToRupees(o.shippingTotal || 0),
        tax_total: paiseToRupees(o.taxTotal || 0),
        total: paiseToRupees(o.total),
        currency: o.currency,
        city: o.shippingAddress?.city || '',
        state: o.shippingAddress?.state || '',
        postal_code: o.shippingAddress?.postalCode || '',
        tracking_number: o.trackingNumber || '',
      }));
    },
  },

  customers: {
    filename: 'dayedes-customers',
    columns: [
      'first_name', 'last_name', 'email', 'phone', 'company', 'status', 'customer_group',
      'tags', 'orders', 'lifetime_value', 'created_at', 'approved_at', 'last_login_at',
    ].map((key) => ({ key, label: key })),
    rows: async (params = {}) => {
      const filter = { role: ROLES.CUSTOMER };
      if (params.status) filter.status = params.status;
      const customers = await User.find(filter).sort({ createdAt: -1 });
      const ltv = await Order.aggregate([
        { $match: { status: { $nin: ['cancelled'] } } },
        { $group: { _id: '$userId', total: { $sum: '$total' }, orders: { $sum: 1 } } },
      ]);
      const ltvById = new Map(ltv.map((r) => [String(r._id), r]));
      return customers.map((c) => {
        const stats = ltvById.get(String(c._id));
        return {
          first_name: c.firstName,
          last_name: c.lastName || '',
          email: c.email,
          phone: c.phone || '',
          company: c.company || '',
          status: c.status,
          customer_group: c.customerGroup || '',
          tags: (c.tags || []).join('|'),
          orders: stats?.orders || 0,
          lifetime_value: paiseToRupees(stats?.total || 0),
          created_at: c.createdAt?.toISOString() || '',
          approved_at: c.approvedAt?.toISOString() || '',
          last_login_at: c.lastLoginAt?.toISOString() || '',
        };
      });
    },
  },
};

export const exportTypes = () => Object.keys(EXPORT_DEFINITIONS);

export async function buildExport(type, params = {}) {
  const definition = EXPORT_DEFINITIONS[type];
  if (!definition) return null;
  const rows = await definition.rows(params);
  return { ...definition, rows };
}

export default { EXPORT_DEFINITIONS, buildExport, exportTypes };
