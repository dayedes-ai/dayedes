import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    url: { type: String, required: true },
    filename: { type: String, required: true },
    folder: { type: String, default: 'products', index: true },
    size: { type: Number, default: 0 },
    contentType: { type: String, default: '' },
    storage: { type: String, enum: ['s3', 'local'], default: 'local' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: ['pending', 'available'], default: 'available' },
  },
  { timestamps: true, versionKey: false },
);

mediaSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    key: this.key,
    url: this.url,
    filename: this.filename,
    folder: this.folder,
    size: this.size,
    contentType: this.contentType,
    storage: this.storage,
    createdAt: this.createdAt,
  };
};

export const Media = mongoose.models.Media || mongoose.model('Media', mediaSchema);
export default Media;
