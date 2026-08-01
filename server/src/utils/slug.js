import slugify from 'slugify';

export const toSlug = (input) =>
  slugify(String(input || ''), { lower: true, strict: true, trim: true, remove: /[*+~.()'"!:@]/g });

/**
 * Slugify and, if taken, append -2, -3 … until unique.
 * `exists` receives a candidate and resolves truthy when it is already used.
 */
export async function uniqueSlug(base, exists) {
  const root = toSlug(base) || 'item';
  let candidate = root;
  let n = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await exists(candidate)) {
    n += 1;
    candidate = `${root}-${n}`;
  }
  return candidate;
}

/** SKU stem from a product title, e.g. "Silk Column Dress" -> "SCD". */
export const skuStem = (title) =>
  String(title || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .padEnd(2, 'X');

export default { toSlug, uniqueSlug, skuStem };
