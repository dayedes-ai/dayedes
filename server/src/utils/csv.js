import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import { stringify as stringifyStream } from 'csv-stringify';

/** Parse a CSV buffer/string into objects keyed by header. */
export function parseCsv(input, { delimiter = ',' } = {}) {
  const records = parse(input, {
    columns: (header) => header.map((h) => String(h || '').trim().toLowerCase().replace(/\s+/g, '_')),
    skip_empty_lines: true,
    trim: true,
    delimiter,
    relax_column_count: true,
    bom: true,
  });
  return records;
}

/** Read just the header row (used for mapping UI). */
export function csvColumns(input) {
  const [header = []] = parse(input, { to_line: 1, skip_empty_lines: true, trim: true, bom: true });
  return header.map((h) => String(h || '').trim().toLowerCase().replace(/\s+/g, '_'));
}

export function toCsv(rows, columns) {
  const header = columns.map((c) => c.label ?? c.key ?? c);
  const keys = columns.map((c) => c.key ?? c);
  const body = rows.map((row) => keys.map((k) => normalise(row[k])));
  return stringify([header, ...body]);
}

/** Streaming variant for large exports. */
export function csvStream(columns) {
  return stringifyStream({
    header: true,
    columns: columns.map((c) => ({ key: c.key ?? c, header: c.label ?? c.key ?? c })),
    cast: { date: (d) => d.toISOString() },
  });
}

function normalise(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.join('|');
  if (typeof value === 'object') return JSON.stringify(value);
  return value;
}

export const csvBool = (value, fallback = false) => {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'y'].includes(String(value).trim().toLowerCase());
};

export const csvInt = (value, fallback = null) => {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  const n = Number.parseInt(String(value).replace(/[^0-9-]/g, ''), 10);
  return Number.isFinite(n) ? n : fallback;
};

export const csvList = (value) =>
  String(value || '')
    .split(/[|,]/)
    .map((s) => s.trim())
    .filter(Boolean);

export default { parseCsv, csvColumns, toCsv, csvStream, csvBool, csvInt, csvList };
