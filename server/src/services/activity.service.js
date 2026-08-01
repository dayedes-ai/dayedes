import ActivityLog from '../models/ActivityLog.js';
import logger from '../config/logger.js';

/**
 * Fire-and-forget audit trail for every mutating admin action.
 * Never throws into the request path — a failed log must not fail a save.
 */
export async function logActivity({ actor, action, entity = '', entityId = '', changes = null, ip = '' } = {}) {
  try {
    return await ActivityLog.create({
      actor: actor
        ? {
            id: actor._id || actor.id || null,
            name: [actor.firstName, actor.lastName].filter(Boolean).join(' ') || actor.email || 'system',
            email: actor.email || '',
            role: actor.role || '',
          }
        : { id: null, name: 'system' },
      action,
      entity,
      entityId: entityId ? String(entityId) : '',
      changes,
      ip,
      at: new Date(),
    });
  } catch (err) {
    logger.warn('activity log failed', { action, message: err.message });
    return null;
  }
}

/** Express-friendly helper — pulls the actor and IP off the request. */
export const record = (req, action, entity, entityId, changes) =>
  logActivity({ actor: req.user, action, entity, entityId, changes, ip: req.ip });

export async function listActivity({ skip = 0, limit = 50, action, entity, actorId } = {}) {
  const filter = {};
  if (action) filter.action = action;
  if (entity) filter.entity = entity;
  if (actorId) filter['actor.id'] = actorId;
  const [items, total] = await Promise.all([
    ActivityLog.find(filter).sort({ at: -1 }).skip(skip).limit(limit),
    ActivityLog.countDocuments(filter),
  ]);
  return { items: items.map((i) => i.toPublic()), total };
}

export default { logActivity, record, listActivity };
