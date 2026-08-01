import { ZodError } from 'zod';
import ApiError from '../utils/apiError.js';
import { sanitizeMongo } from '../utils/sanitize.js';

const formatIssues = (error) =>
  error.issues.map((issue) => ({
    field: issue.path.join('.') || '(root)',
    message: issue.message,
  }));

/**
 * validate({ body, query, params }) — each value is a zod schema.
 * Parsed output replaces the raw input, so handlers always see clean data.
 */
export function validate(schemas = {}) {
  return (req, _res, next) => {
    try {
      if (schemas.body) req.body = schemas.body.parse(sanitizeMongo(req.body ?? {}));
      if (schemas.query) {
        req.validatedQuery = schemas.query.parse(sanitizeMongo(req.query ?? {}));
        Object.defineProperty(req, 'query', { value: req.validatedQuery, writable: true, configurable: true });
      }
      if (schemas.params) req.params = schemas.params.parse(sanitizeMongo(req.params ?? {}));
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(ApiError.validation('The submitted data is invalid', formatIssues(err)));
      }
      return next(err);
    }
  };
}

export { formatIssues };
export default validate;
