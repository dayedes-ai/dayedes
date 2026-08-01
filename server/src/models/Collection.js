import mongoose from 'mongoose';

const collectionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    position: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    seo: {
      title: { type: String, default: '' },
      description: { type: String, default: '' },
    },
  },
  { timestamps: true, versionKey: false },
);

collectionSchema.methods.toPublic = function toPublic(productCount = 0) {
  return {
    id: String(this._id),
    name: this.name,
    slug: this.slug,
    description: this.description || '',
    image: this.image || '',
    position: this.position || 0,
    isActive: this.isActive,
    isFeatured: Boolean(this.isFeatured),
    productCount,
    seo: { title: this.seo?.title || '', description: this.seo?.description || '' },
  };
};

export const Collection = mongoose.models.Collection || mongoose.model('Collection', collectionSchema);
export default Collection;
