import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLE_VALUES, ROLES, USER_STATUS, USER_STATUS_VALUES, ELEVATED_ROLES } from '../config/constants.js';

export const BCRYPT_ROUNDS = 12;

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, default: 'Home', trim: true },
    firstName: { type: String, default: '', trim: true },
    lastName: { type: String, default: '', trim: true },
    line1: { type: String, required: true, trim: true },
    line2: { type: String, default: '', trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, default: 'IN', trim: true },
    phone: { type: String, default: '', trim: true },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true, timestamps: false },
);

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, default: '', trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, default: '', trim: true },
    company: { type: String, default: '', trim: true },
    reason: { type: String, default: '', trim: true },

    role: { type: String, enum: ROLE_VALUES, default: ROLES.CUSTOMER, index: true },
    status: { type: String, enum: USER_STATUS_VALUES, default: USER_STATUS.PENDING, index: true },
    permissions: { type: [String], default: [] },

    addresses: { type: [addressSchema], default: [] },
    defaultAddressId: { type: mongoose.Schema.Types.ObjectId, default: null },

    approvedAt: { type: Date, default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    rejectionReason: { type: String, default: null },
    lastLoginAt: { type: Date, default: null },

    tags: { type: [String], default: [] },
    internalNotes: { type: String, default: '' },
    customerGroup: { type: String, default: 'retail' },

    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpiresAt: { type: Date, default: null, select: false },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ firstName: 'text', lastName: 'text', email: 'text', company: 'text' });

userSchema.virtual('name').get(function name() {
  return [this.firstName, this.lastName].filter(Boolean).join(' ').trim();
});

/** Hash and set the password using bcrypt cost 12. */
userSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, BCRYPT_ROUNDS);
};

userSchema.methods.verifyPassword = function verifyPassword(plain) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.isStaff = function isStaff() {
  return this.role !== ROLES.CUSTOMER;
};

userSchema.methods.hasPermission = function hasPermission(permission) {
  if (ELEVATED_ROLES.includes(this.role)) return true;
  return (this.permissions || []).includes(permission);
};

userSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    firstName: this.firstName,
    lastName: this.lastName || '',
    email: this.email,
    phone: this.phone || '',
    company: this.company || '',
    role: this.role,
    status: this.status,
    permissions: this.permissions || [],
    addresses: (this.addresses || []).map((a) => ({
      id: String(a._id),
      label: a.label,
      firstName: a.firstName,
      lastName: a.lastName,
      line1: a.line1,
      line2: a.line2 || '',
      city: a.city,
      state: a.state,
      postalCode: a.postalCode,
      country: a.country || 'IN',
      phone: a.phone || '',
      isDefault: Boolean(a.isDefault),
    })),
    defaultAddressId: this.defaultAddressId ? String(this.defaultAddressId) : null,
    approvedAt: this.approvedAt || null,
    rejectionReason: this.rejectionReason || null,
    createdAt: this.createdAt,
    lastLoginAt: this.lastLoginAt || null,
  };
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;
