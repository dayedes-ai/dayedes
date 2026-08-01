import express, { Router } from 'express';
import asyncHandler from '../middleware/asyncHandler.js';
import ApiError from '../utils/apiError.js';
import { ok } from '../utils/apiResponse.js';
import Media from '../models/Media.js';
import { putObject, verifyLocalSignature, publicUrlFor } from '../services/s3.service.js';
import { UPLOAD_LIMITS } from '../config/constants.js';

/**
 * Local-disk twin of an S3 presigned PUT. The admin uses exactly the same
 * `PUT uploadUrl` with the raw file body whether or not S3 is configured.
 */
const router = Router();

router.put(
  '/local/*',
  express.raw({ type: '*/*', limit: UPLOAD_LIMITS.maxFileSize }),
  asyncHandler(async (req, res) => {
    const key = req.params[0];
    const { expires, signature } = req.query;
    if (!verifyLocalSignature(key, expires, signature)) {
      throw ApiError.forbidden('That upload link is invalid or has expired.');
    }
    const contentType = req.headers['content-type'] || 'application/octet-stream';
    if (!UPLOAD_LIMITS.mimeTypes.includes(contentType)) {
      throw ApiError.validation(`Unsupported file type "${contentType}"`);
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw ApiError.validation('Empty upload body.');

    await putObject({ key, body: req.body, contentType });
    await Media.findOneAndUpdate(
      { key },
      { key, url: publicUrlFor(key), size: req.body.length, contentType, status: 'available' },
      { upsert: true },
    );
    return ok(res, { key, url: publicUrlFor(key), size: req.body.length });
  }),
);

export default router;
