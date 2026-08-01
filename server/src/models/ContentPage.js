import mongoose from 'mongoose';
import { CONTENT_PAGE_KEYS } from '../config/constants.js';

const sectionSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    position: { type: Number, default: 0 },
    visible: { type: Boolean, default: true },
    data: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  },
  { _id: true },
);

const contentPageSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true, enum: CONTENT_PAGE_KEYS },
    title: { type: String, required: true },
    sections: { type: [sectionSchema], default: [] },
    body: { type: String, default: '' },
    seo: {
      title: { type: String, default: '' },
      description: { type: String, default: '' },
    },
    published: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false },
);

contentPageSchema.methods.toPublic = function toPublic() {
  return {
    key: this.key,
    title: this.title,
    published: this.published,
    sections: [...(this.sections || [])]
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((s) => ({
        id: String(s._id),
        type: s.type,
        position: s.position ?? 0,
        visible: s.visible !== false,
        data: s.data || {},
      })),
    body: this.body || '',
    seo: { title: this.seo?.title || '', description: this.seo?.description || '' },
    updatedAt: this.updatedAt,
  };
};

export const ContentPage = mongoose.models.ContentPage || mongoose.model('ContentPage', contentPageSchema);
export default ContentPage;
