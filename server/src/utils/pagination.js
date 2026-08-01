export const MAX_LIMIT = 100;

/** Normalise ?page & ?limit into skip/limit, clamped to sane bounds. */
export function parsePagination(query = {}, { defaultLimit = 20, maxLimit = MAX_LIMIT } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(Math.max(1, rawLimit), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}

export function buildMeta({ page, limit, total }) {
  return { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

export default { parsePagination, buildMeta, MAX_LIMIT };
