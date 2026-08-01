import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

const handler = (_req, res) =>
  res.status(429).json({
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down and try again shortly.' },
  });

const base = {
  standardHeaders: true,
  legacyHeaders: false,
  handler,
  // Tests hammer the API deliberately; disable there so suites stay deterministic.
  skip: () => env.isTest,
};

/** 10 attempts / 15 min on the credential endpoints. */
export const authLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 10 });

/** Generous global ceiling so a runaway client cannot exhaust the API. */
export const apiLimiter = rateLimit({ ...base, windowMs: 60 * 1000, limit: 300 });

/** Public write endpoints (contact form, password reset). */
export const strictLimiter = rateLimit({ ...base, windowMs: 60 * 60 * 1000, limit: 20 });

export default { authLimiter, apiLimiter, strictLimiter };
