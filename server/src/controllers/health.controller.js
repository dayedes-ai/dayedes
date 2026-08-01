import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import asyncHandler from '../middleware/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import { dbStatus } from '../config/db.js';
import { storageStatus } from '../services/s3.service.js';
import { status as razorpayStatus } from '../services/razorpay.service.js';
import env from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let version = '1.0.0';
try {
  const pkg = JSON.parse(await readFile(path.resolve(__dirname, '../../package.json'), 'utf8'));
  version = pkg.version || version;
} catch {
  /* keep the default */
}

export const health = asyncHandler(async (_req, res) =>
  ok(res, {
    status: 'ok',
    db: dbStatus(),
    s3: storageStatus(),
    razorpay: razorpayStatus(),
    uptime: Math.round(process.uptime()),
    version,
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  }),
);

export default { health };
