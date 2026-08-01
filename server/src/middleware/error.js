import { ZodError } from 'zod';
import mongoose from 'mongoose';
import ApiError from '../utils/apiError.js';
import { ERROR_CODES } from '../config/constants.js';
import env from '../config/env.js';
import logger from '../config/logger.js';
import { formatIssues } from './validate.js';

export function notFound(req, _res, next) {
  next(new ApiError('NOT_FOUND', `Route ${req.method} ${req.originalUrl} does not exist`));
}

/** Translate anything thrown anywhere into the contract error envelope. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let code = 'SERVER_ERROR';
  let message = 'Something went wrong. Please try again.';
  let details;
  let status = 500;

  if (err instanceof ApiError) {
    code = err.code;
    message = err.message;
    details = err.details;
    status = err.status;
  } else if (err instanceof ZodError) {
    code = 'VALIDATION_ERROR';
    message = 'The submitted data is invalid';
    details = formatIssues(err);
    status = 400;
  } else if (err instanceof mongoose.Error.ValidationError) {
    code = 'VALIDATION_ERROR';
    message = 'The submitted data is invalid';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    status = 400;
  } else if (err instanceof mongoose.Error.CastError) {
    code = 'VALIDATION_ERROR';
    message = `Invalid value for "${err.path}"`;
    details = [{ field: err.path, message: `Expected a valid ${err.kind}` }];
    status = 400;
  } else if (err?.code === 11000) {
    code = 'CONFLICT';
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    message = fields.length ? `A record with that ${fields.join(', ')} already exists` : 'Duplicate record';
    details = fields.map((f) => ({ field: f, message: 'Already in use' }));
    status = 409;
  } else if (err?.type === 'entity.too.large') {
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body is too large';
    status = 413;
  } else if (err?.type === 'entity.parse.failed') {
    code = 'VALIDATION_ERROR';
    message = 'Request body is not valid JSON';
    status = 400;
  } else if (err?.code === 'LIMIT_FILE_SIZE') {
    code = 'VALIDATION_ERROR';
    message = 'File exceeds the 10 MB limit';
    status = 400;
  } else if (err?.code === 'LIMIT_FILE_COUNT' || err?.code === 'LIMIT_UNEXPECTED_FILE') {
    code = 'VALIDATION_ERROR';
    message = 'Too many files, or an unexpected file field';
    status = 400;
  } else if (err?.status === 403 && /cors/i.test(err.message || '')) {
    code = 'FORBIDDEN';
    message = 'Origin not allowed';
    status = 403;
  }

  status = status || ERROR_CODES[code] || 500;

  if (status >= 500) {
    logger.error('unhandled error', { path: req.originalUrl, method: req.method, message: err?.message, stack: err?.stack });
  } else {
    logger.debug('request error', { path: req.originalUrl, code, message });
  }

  const body = { success: false, error: { code, message } };
  if (details) body.error.details = details;
  if (!env.isProd && status >= 500 && err?.stack) body.error.stack = err.stack.split('\n').slice(0, 5);
  return res.status(status).json(body);
}

export default { notFound, errorHandler };
