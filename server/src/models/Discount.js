import mongoose from 'mongoose';
import { DISCOUNT_TYPES } from '../config/constants.js';

const discountSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    description: { type: String, default: '' },
    type: { type: String, enum: DISCOUNT_TYPES, required: true },
    value: { type: Number, default: 0, min: 0 },
    minSubtotal: { type: Number, default: 0, min: 0 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    usageLimit: { type: Number, default: null },
    usageCount: { type: Number, default: 0 },
    perCustomerLimit: { type: Number, default: null },
    // Declared as a sub-schema so the inner `type` field is unambiguous to Mongoose.
    appliesTo: {
      type: new mongoose.Schema(
        {
          type: { type: String, enum: ['all', 'products', 'categories'], default: 'all' },
          ids: [{ type: mongoose.Schema.Types.ObjectId }],
        },
        { _id: false },
      ),
      default: () => ({ type: 'all', ids: [] }),
    },
    usedBy: {
      type: [
        new mongoose.Schema(
          { userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, count: { type: Number, default: 0 } },
          { _id: false },
        ),
      ],
      default: [],
    },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false },
);

discountSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    code: this.code,
    description: this.description || '',
    type: this.type,
    value: this.value,
    minSubtotal: this.minSubtotal || 0,
    startsAt: this.startsAt || null,
    endsAt: this.endsAt || null,
    usageLimit: this.usageLimit ?? null,
    usageCount: this.usageCount || 0,
    perCustomerLimit: this.perCustomerLimit ?? null,
    appliesTo: {
      type: this.appliesTo?.type || 'all',
      ids: (this.appliesTo?.ids || []).map(String),
    },
    isActive: this.isActive,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Discount = mongoose.models.Discount || mongoose.model('Discount', discountSchema);
export default Discount;
