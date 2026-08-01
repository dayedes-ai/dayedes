import asyncHandler from '../../middleware/asyncHandler.js';
import { ok } from '../../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import { listActivity } from '../../services/activity.service.js';

export const list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50 });
  const { items, total } = await listActivity({
    skip,
    limit,
    action: req.query.action,
    entity: req.query.entity,
    actorId: req.query.actorId,
  });
  return ok(res, items, buildMeta({ page, limit, total }));
});

export default { list };
