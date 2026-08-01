import { ERROR_CODES } from '../config/constants.js';

/** Application-level error carrying a contract error code. */
export class ApiError extends Error {
  constructor(code, message, details = undefined, status = undefined) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status || ERROR_CODES[code] || 500;
    if (details) this.details = details;
    this.expose = true;
  }

  static validation(message = 'Validation failed', details) {
    return new ApiError('VALIDATION_ERROR', message, details);
  }
  static unauthenticated(message = 'Authentication required') {
    return new ApiError('UNAUTHENTICATED', message);
  }
  static forbidden(message = 'You do not have access to this resource') {
    return new ApiError('FORBIDDEN', message);
  }
  static notFound(message = 'Resource not found') {
    return new ApiError('NOT_FOUND', message);
  }
  static conflict(message = 'Resource already exists', details) {
    return new ApiError('CONFLICT', message, details);
  }
  static server(message = 'Something went wrong') {
    return new ApiError('SERVER_ERROR', message);
  }
}

export default ApiError;
