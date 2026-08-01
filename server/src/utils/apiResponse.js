/**
 * The only two shapes the API is allowed to return.
 *   success: { success: true, data, meta? }
 *   failure: { success: false, error: { code, message, details? } }
 */
export function ok(res, data, meta, status = 200) {
  const body = { success: true, data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

export function created(res, data, meta) {
  return ok(res, data, meta, 201);
}

export function fail(res, code, message, details, status = 400) {
  const error = { code, message };
  if (details) error.details = details;
  return res.status(status).json({ success: false, error });
}

export default { ok, created, fail };
