/**
 * All money is an integer number of paise. No floats, ever.
 */
export const toPaise = (rupees) => Math.round(Number(rupees) * 100);
export const toRupees = (paise) => Math.round(Number(paise)) / 100;

export const clampMoney = (value) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Sum an array of integer amounts safely. */
export const sum = (values) => values.reduce((acc, v) => acc + Math.round(Number(v) || 0), 0);

/** Line total for a unit price × quantity. */
export const lineTotal = (unitPrice, quantity) => Math.round(Number(unitPrice) || 0) * Math.max(0, Math.trunc(Number(quantity) || 0));

/** Percentage of an amount, rounded to the nearest paise. */
export const percentOf = (amount, percent) => Math.round((Math.round(Number(amount) || 0) * Number(percent || 0)) / 100);

/** Format for emails / CSV exports — the clients have their own formatter. */
export const formatMoney = (paise, currency = 'INR') => {
  const value = toRupees(paise);
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
};

export default { toPaise, toRupees, clampMoney, sum, lineTotal, percentOf, formatMoney };
