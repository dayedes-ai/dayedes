import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    actor: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      name: { type: String, default: 'system' },
      email: { type: String, default: '' },
      role: { type: String, default: '' },
    },
    action: { type: String, required: true, index: true },
    entity: { type: String, default: '', index: true },
    entityId: { type: String, default: '' },
    changes: { type: mongoose.Schema.Types.Mixed, default: null },
    ip: { type: String, default: '' },
    at: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false },
);

activityLogSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    actor: { id: this.actor?.id ? String(this.actor.id) : null, name: this.actor?.name || 'system' },
    action: this.action,
    entity: this.entity || '',
    entityId: this.entityId || '',
    changes: this.changes || null,
    at: this.at,
  };
};

export const ActivityLog = mongoose.models.ActivityLog || mongoose.model('ActivityLog', activityLogSchema);
export default ActivityLog;
