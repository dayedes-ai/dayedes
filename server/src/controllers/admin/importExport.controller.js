import { z } from 'zod';
import asyncHandler from '../../middleware/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { ok } from '../../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import { previewImport, commitImport, templateFor, listJobs } from '../../services/import.service.js';
import { buildExport } from '../../services/export.service.js';
import { toCsv } from '../../utils/csv.js';
import { record } from '../../services/activity.service.js';
import { IMPORT_TYPES, EXPORT_TYPES } from '../../config/constants.js';

export const schemas = {
  commit: z.object({ importId: z.string().min(1), mapping: z.record(z.string()).optional() }),
};

export const template = asyncHandler(async (req, res) => {
  const type = IMPORT_TYPES.includes(req.query.type) ? req.query.type : 'products';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="dayedes-${type}-template.csv"`);
  return res.send(templateFor(type));
});

/** Dry run. Nothing is written to the catalogue. */
export const preview = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.validation('Attach a CSV file in the "file" field.');
  const type = IMPORT_TYPES.includes(req.body?.type) ? req.body.type : 'products';
  const result = await previewImport({ type, buffer: req.file.buffer, filename: req.file.originalname, user: req.user });
  await record(req, 'import.previewed', 'importJob', result.importId, { type, rows: result.totalRows });
  return ok(res, result);
});

export const commit = asyncHandler(async (req, res) => {
  const result = await commitImport({ importId: req.body.importId, user: req.user });
  await record(req, 'import.committed', 'importJob', req.body.importId, {
    created: result.created,
    updated: result.updated,
    failed: result.failed,
  });
  return ok(res, result);
});

export const jobs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25 });
  const { items, total } = await listJobs({ skip, limit });
  return ok(res, items, buildMeta({ page, limit, total }));
});

export const exportCsv = asyncHandler(async (req, res) => {
  const type = req.query.type;
  if (!EXPORT_TYPES.includes(type)) {
    throw ApiError.validation(`Unknown export type. Choose one of: ${EXPORT_TYPES.join(', ')}`);
  }
  const result = await buildExport(type, req.query);
  const csv = toCsv(result.rows, result.columns);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${result.filename}-${new Date().toISOString().slice(0, 10)}.csv"`);
  return res.send(csv);
});

export default { schemas, template, preview, commit, jobs, exportCsv };
