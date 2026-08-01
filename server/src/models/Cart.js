import mongoose from 'mongoose';
import { CURRENCY } from '../config/constants.js';

const addressSubSchema = new mongoose.Schema(
  {
    label: { type: String, default: '' },
    firstName: { type: String, default: '' },
    lastName: { type: String, default: '' },
    line1: { type: String, default: '' },
    line2: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    postalCode: { type: String, default: '' },
    country: { type: String, default: 'IN' },
    phone: { type: String, default: '' },
  },
  { _id: false },
);

const cartItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    quantity: { type: Number, required: true, min: 1 },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const checkoutSchema = new mongoose.Schema(
  {
    checkoutId: { type: String },
    email: String,
    shippingAddress: addressSubSchema,
    billingAddress: addressSubSchema,
    shippingMethod: {
      id: String,
      name: String,
      amount: Number,
    },
    notes: { type: String, default: '' },
    totals: {
      subtotal: Number,
      discountTotal: Number,
      shippingTotal: Number,
      taxTotal: Number,
      total: Number,
    },
    expiresAt: Date,
  },
  { _id: false },
);

const cartSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    cartKey: { type: String, default: null, index: true },
    items: { type: [cartItemSchema], default: [] },
    discountCode: { type: String, default: null },
    shippingAddress: { type: addressSubSchema, default: null },
    shippingMethodId: { type: String, default: null },
    currency: { type: String, default: CURRENCY },
    status: { type: String, enum: ['active', 'completed', 'abandoned'], default: 'active', index: true },
    checkout: { type: checkoutSchema, default: null },
    completedAt: { type: Date, default: null },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
  },
  { timestamps: true, versionKey: false },
);

cartSchema.index({ userId: 1, status: 1 });
cartSchema.index({ 'checkout.checkoutId': 1 });

export const Cart = mongoose.models.Cart || mongoose.model('Cart', cartSchema);
export default Cart;
