/**
 * Strip Mongo operator keys ($gt, $where, dotted paths) from anything that
 * came off the wire, so user input can never become a query operator.
 */
export function sanitizeMongo(value, depth = 0) {
  if (value === null || value === undefined || depth > 8) return value;
  if (Array.isArray(value)) return value.map((v) => sanitizeMongo(v, depth + 1));
  if (typeof value === 'object') {
    if (value instanceof Date || Buffer.isBuffer(value)) return value;
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) continue;
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      out[key] = sanitizeMongo(val, depth + 1);
    }
    return out;
  }
  return value;
}

/** Escape a user string before using it inside a RegExp. */
export const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default { sanitizeMongo, escapeRegex };
