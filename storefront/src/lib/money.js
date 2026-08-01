/**
 * All money in the Dayedes API is an integer number of paise (INR minor units).
 * Never do float arithmetic on these values outside of these helpers.
 */

const formatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function toRupees(paise) {
  const value = Number(paise);
  return Number.isFinite(value) ? value / 100 : 0;
}

/** formatINR(1249900) → "₹12,499.00" */
export function formatINR(paise, { compact = false } = {}) {
  const rupees = toRupees(paise);
  if (compact || Number.isInteger(rupees)) {
    return compactFormatter.format(rupees);
  }
  return formatter.format(rupees);
}

/** Alias matching the contract's `formatMoney` helper name. */
export const formatMoney = formatINR;

/** "₹12,499 – ₹14,999" or a single price when min === max. */
export function formatPriceRange(range) {
  if (!range) return '';
  const { min, max } = range;
  if (min == null && max == null) return '';
  if (min == null || max == null || min === max) return formatINR(min ?? max);
  return `${formatINR(min)} – ${formatINR(max)}`;
}

export function discountPercent(price, compareAtPrice) {
  if (!compareAtPrice || !price || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

/** Parses a rupee string from an input field into paise. */
export function rupeesToPaise(value) {
  const num = Number(String(value ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) ? Math.round(num * 100) : 0;
}
