import mongoose from 'mongoose';
import { CURRENCY, DEFAULT_LOW_STOCK_THRESHOLD, PRODUCT_STATUS } from '../config/constants.js';

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    alt: { type: String, default: '' },
    position: { type: Number, default: 0 },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: true },
);

const variantSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, trim: true },
    title: { type: String, default: '' },
    // Plain object keyed by option name, e.g. { Size: 'S', Colour: 'Indigo' }
    options: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, default: null, min: 0 },
    inventoryQuantity: { type: Number, default: 0, min: 0 },
    reserved: { type: Number, default: 0, min: 0 },
    incoming: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: DEFAULT_LOW_STOCK_THRESHOLD, min: 0 },
    allowBackorder: { type: Boolean, default: false },
    weightGrams: { type: Number, default: 0, min: 0 },
    barcode: { type: String, default: '' },
    image: { type: String, default: null },
  },
  { _id: true },
);

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    handle: { type: String, required: true, lowercase: true, trim: true, index: true },
    subtitle: { type: String, default: '' },
    description: { type: String, default: '' },
    status: { type: String, enum: PRODUCT_STATUS, default: 'draft', index: true },

    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    collections: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Collection', index: true }],

    images: { type: [imageSchema], default: [] },
    options: {
      type: [
        new mongoose.Schema({ name: { type: String, required: true }, values: { type: [String], default: [] } }, { _id: false }),
      ],
      default: [],
    },
    variants: { type: [variantSchema], default: [] },

    material: { type: String, default: '' },
    careInstructions: { type: String, default: '' },
    fitNotes: { type: String, default: '' },
    sizeGuideKey: { type: String, default: 'womens-apparel' },

    tags: { type: [String], default: [], index: true },
    isFeatured: { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },

    rating: {
      average: { type: Number, default: 0 },
      count: { type: Number, default: 0 },
    },
    salesCount: { type: Number, default: 0, index: true },
    viewCount: { type: Number, default: 0 },

    // Denormalised for sorting / filtering — kept in sync by the pre-save hook.
    priceMin: { type: Number, default: 0, index: true },
    priceMax: { type: Number, default: 0 },
    compareAtPrice: { type: Number, default: null },
    totalInventory: { type: Number, default: 0 },
    currency: { type: String, default: CURRENCY },

    seo: {
      title: { type: String, default: '' },
      description: { type: String, default: '' },
    },

    publishedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

productSchema.index({ title: 'text', description: 'text', subtitle: 'text', tags: 'text' });
productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({ 'variants.sku': 1 });

/** Recompute denormalised price/inventory rollups from the variant list. */
export function syncProductRollups(doc) {
  const prices = (doc.variants || []).map((v) => v.price).filter((p) => typeof p === 'number');
  doc.priceMin = prices.length ? Math.min(...prices) : 0;
  doc.priceMax = prices.length ? Math.max(...prices) : 0;
  const compares = (doc.variants || []).map((v) => v.compareAtPrice).filter((p) => typeof p === 'number' && p > 0);
  doc.compareAtPrice = compares.length ? Math.max(...compares) : null;
  doc.totalInventory = (doc.variants || []).reduce((sum, v) => sum + (v.inventoryQuantity || 0), 0);

  // Derive the option matrix from the variants so it can never drift.
  const optionMap = new Map();
  for (const v of doc.variants || []) {
    for (const [name, value] of Object.entries(v.options || {})) {
      if (!optionMap.has(name)) optionMap.set(name, new Set());
      if (value) optionMap.get(name).add(String(value));
    }
  }
  if (optionMap.size) {
    doc.options = [...optionMap.entries()].map(([name, values]) => ({ name, values: [...values] }));
  }

  // Exactly one primary image, positions normalised.
  const images = [...(doc.images || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  images.forEach((img, idx) => {
    img.position = idx;
    img.isPrimary = idx === 0;
  });
  doc.images = images;
  return doc;
}

productSchema.pre('save', function preSave(next) {
  syncProductRollups(this);
  if (this.status === 'published' && !this.publishedAt) this.publishedAt = new Date();
  next();
});

productSchema.virtual('thumbnail').get(function thumbnail() {
  const primary = (this.images || []).find((i) => i.isPrimary) || (this.images || [])[0];
  return primary ? primary.url : '';
});

export const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
export default Product;
