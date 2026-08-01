import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false },
);

/**
 * Atomically increment a named counter and return the new value.
 * Upsert + $inc is a single round trip, so concurrent callers can never
 * receive the same sequence number.
 */
counterSchema.statics.next = async function next(key, step = 1) {
  const doc = await this.findOneAndUpdate({ _id: key }, { $inc: { seq: step } }, { new: true, upsert: true });
  return doc.seq;
};

export const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);
export default Counter;
