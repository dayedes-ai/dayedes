import mongoose from 'mongoose';
import { IMPORT_TYPES } from '../config/constants.js';

const importErrorSchema = new mongoose.Schema(
  { row: Number, field: String, message: String, value: mongoose.Schema.Types.Mixed },
  { _id: false },
);

const importJobSchema = new mongoose.Schema(
  {
    type: { type: String, enum: IMPORT_TYPES, required: true },
    filename: { type: String, default: 'upload.csv' },
    status: { type: String, enum: ['preview', 'committed', 'failed', 'expired'], default: 'preview', index: true },
    columns: { type: [String], default: [] },
    mapping: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    // Parsed + normalised rows held for the commit phase. Never applied at preview time.
    rows: { type: [mongoose.Schema.Types.Mixed], default: [] },
    errors: { type: [importErrorSchema], default: [] },
    summary: {
      create: { type: Number, default: 0 },
      update: { type: Number, default: 0 },
      skip: { type: Number, default: 0 },
      error: { type: Number, default: 0 },
    },
    totals: {
      created: { type: Number, default: 0 },
      updated: { type: Number, default: 0 },
      skipped: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      rows: { type: Number, default: 0 },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    committedAt: { type: Date, default: null },
    // Preview payloads self-destruct after an hour.
    expiresAt: { type: Date, default: () => new Date(Date.now() + 60 * 60 * 1000) },
  },
  { timestamps: true, versionKey: false, suppressReservedKeysWarning: true },
);

importJobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

importJobSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    type: this.type,
    filename: this.filename,
    status: this.status,
    columns: this.columns || [],
    summary: {
      create: this.summary?.create || 0,
      update: this.summary?.update || 0,
      skip: this.summary?.skip || 0,
      error: this.summary?.error || 0,
    },
    totals: {
      created: this.totals?.created || 0,
      updated: this.totals?.updated || 0,
      skipped: this.totals?.skipped || 0,
      failed: this.totals?.failed || 0,
      rows: this.totals?.rows || 0,
    },
    errors: (this.errors || []).slice(0, 200),
    createdBy: this.createdBy ? String(this.createdBy) : null,
    createdAt: this.createdAt,
    committedAt: this.committedAt,
  };
};

export const ImportJob = mongoose.models.ImportJob || mongoose.model('ImportJob', importJobSchema);
export default ImportJob;
