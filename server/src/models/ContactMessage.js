import mongoose from 'mongoose';
import { CONTACT_STATUS } from '../config/constants.js';

const contactMessageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    subject: { type: String, default: '', trim: true },
    message: { type: String, required: true },
    orderNumber: { type: String, default: '' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: CONTACT_STATUS, default: 'new', index: true },
    internalNote: { type: String, default: '' },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false },
);

contactMessageSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    subject: this.subject || '',
    message: this.message,
    orderNumber: this.orderNumber || '',
    userId: this.userId ? String(this.userId) : null,
    status: this.status,
    internalNote: this.internalNote || '',
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const ContactMessage = mongoose.models.ContactMessage || mongoose.model('ContactMessage', contactMessageSchema);
export default ContactMessage;
