import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, default: '' },
    parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    image: { type: String, default: '' },
    position: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    seo: {
      title: { type: String, default: '' },
      description: { type: String, default: '' },
    },
  },
  { timestamps: true, versionKey: false },
);

categorySchema.methods.toPublic = function toPublic(productCount = 0, children = []) {
  return {
    id: String(this._id),
    name: this.name,
    slug: this.slug,
    description: this.description || '',
    parentId: this.parentId ? String(this.parentId) : null,
    image: this.image || '',
    position: this.position || 0,
    isActive: this.isActive,
    productCount,
    children,
    seo: { title: this.seo?.title || '', description: this.seo?.description || '' },
  };
};

export const Category = mongoose.models.Category || mongoose.model('Category', categorySchema);
export default Category;
