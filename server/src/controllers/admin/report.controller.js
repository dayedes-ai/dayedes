import asyncHandler from '../../middleware/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { ok } from '../../utils/apiResponse.js';
import { listReportDefinitions, runReport } from '../../services/report.service.js';
import { toCsv } from '../../utils/csv.js';

export const definitions = asyncHandler(async (_req, res) => ok(res, listReportDefinitions()));

export const run = asyncHandler(async (req, res) => {
  const result = await runReport(req.params.report, {
    from: req.query.from,
    to: req.query.to,
    groupBy: req.query.groupBy,
    status: req.query.status,
  });
  if (!result) throw ApiError.notFound(`There is no report called "${req.params.report}".`);

  if (req.query.format === 'csv') {
    const csv = toCsv(result.rows, result.columns);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="dayedes-${req.params.report}-${Date.now()}.csv"`);
    return res.send(csv);
  }

  return ok(res, result);
});

export default { definitions, run };
