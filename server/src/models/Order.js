import mongoose from 'mongoose';
import {
  CURRENCY,
  FULFILLMENT_STATUS,
  ORDER_STATUS,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
} from '../config/constants.js';

const orderAddressSchema = new mongoose.Schema(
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

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    variantId: { type: mongoose.Schema.Types.ObjectId },
    title: String,
    variantTitle: String,
    sku: String,
    slug: String,
    thumbnail: String,
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true },
    lineTotal: { type: Number, required: true },
    restocked: { type: Boolean, default: false },
  },
  { _id: true },
);

const timelineSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    type: { type: String, default: 'note' },
    message: { type: String, default: '' },
    by: { type: String, default: 'system' },
  },
  { _id: true },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    email: { type: String, required: true, lowercase: true, index: true },

    items: { type: [orderItemSchema], default: [] },

    subtotal: { type: Number, required: true },
    discountTotal: { type: Number, default: 0 },
    shippingTotal: { type: Number, default: 0 },
    taxTotal: { type: Number, default: 0 },
    total: { type: Number, required: true },
    refundedTotal: { type: Number, default: 0 },
    currency: { type: String, default: CURRENCY },
    taxRatePercent: { type: Number, default: 0 },

    discount: {
      type: new mongoose.Schema(
        { code: String, type: { type: String }, value: Number, amount: Number },
        { _id: false },
      ),
      default: null,
    },

    status: { type: String, enum: ORDER_STATUS, default: 'pending', index: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUS, default: 'unpaid', index: true },
    fulfillmentStatus: { type: String, enum: FULFILLMENT_STATUS, default: 'unfulfilled', index: true },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'cod' },
    payment: {
      provider: { type: String, default: '' },
      orderId: { type: String, default: '' },
      paymentId: { type: String, default: '' },
      signature: { type: String, default: '' },
    },

    shippingAddress: { type: orderAddressSchema, default: () => ({}) },
    billingAddress: { type: orderAddressSchema, default: () => ({}) },
    shippingMethod: {
      id: { type: String, default: '' },
      name: { type: String, default: '' },
      amount: { type: Number, default: 0 },
    },

    trackingNumber: { type: String, default: null },
    trackingUrl: { type: String, default: null },
    carrier: { type: String, default: null },

    notes: { type: String, default: '' },
    timeline: { type: [timelineSchema], default: [] },
    refunds: {
      type: [
        new mongoose.Schema(
          { amount: Number, reason: String, at: { type: Date, default: Date.now }, by: String },
          { _id: true },
        ),
      ],
      default: [],
    },

    cartId: { type: mongoose.Schema.Types.ObjectId, ref: 'Cart', default: null },
    inventoryRestocked: { type: Boolean, default: false },
    placedAt: { type: Date, default: Date.now, index: true },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
export default Order;
