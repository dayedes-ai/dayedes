import mongoose from 'mongoose';

const faqSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, trim: true, index: true },
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true },
    position: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

faqSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    category: this.category,
    question: this.question,
    answer: this.answer,
    position: this.position ?? 0,
    isActive: this.isActive,
  };
};

export const Faq = mongoose.models.Faq || mongoose.model('Faq', faqSchema);
export default Faq;
