import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import morgan from 'morgan';
import env from './config/env.js';
import logger from './config/logger.js';
import routes from './routes/index.js';
import paymentController from './controllers/payment.controller.js';
import { notFound, errorHandler } from './middleware/error.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { sanitizeMongo } from './utils/sanitize.js';
import ApiError from './utils/apiError.js';
import { UPLOAD_ROOT, LOCAL_MOUNT } from './services/s3.service.js';

export function createApp() {
  const app = express();

  // Render (and most PaaS) terminate TLS upstream — trust the proxy so rate
  // limiting and req.ip see the real client address.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: env.isProd ? undefined : false,
    }),
  );

  const allowed = new Set(env.CORS_ORIGINS);
  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin / server-to-server requests carry no Origin header.
        if (!origin) return callback(null, true);
        if (allowed.has(origin)) return callback(null, true);
        return callback(new ApiError('FORBIDDEN', `Origin ${origin} is not allowed to call this API.`));
      },
      credentials: true,
      exposedHeaders: ['Content-Disposition'],
    }),
  );

  app.use(compression());
  app.use(cookieParser());

  if (!env.isTest) {
    app.use(
      morgan(env.isProd ? 'combined' : 'dev', {
        stream: { write: (line) => logger.info(line.trim()) },
        skip: (req) => req.path === '/api/health',
      }),
    );
  }

  // The Razorpay webhook is the one route that must see the untouched raw body
  // so the HMAC signature can be verified — mount it before the JSON parser.
  app.post(
    '/api/payments/razorpay/webhook',
    express.raw({ type: '*/*', limit: '1mb' }),
    paymentController.webhook,
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Strip Mongo operators from anything user supplied.
  app.use((req, _res, next) => {
    if (req.body) req.body = sanitizeMongo(req.body);
    if (req.params) req.params = sanitizeMongo(req.params);
    if (req.query && Object.keys(req.query).length) {
      Object.defineProperty(req, 'query', { value: sanitizeMongo(req.query), writable: true, configurable: true });
    }
    next();
  });

  // Local media, served with the same public URL shape the S3 path produces.
  app.use(LOCAL_MOUNT, express.static(UPLOAD_ROOT, { maxAge: env.isProd ? '30d' : 0, fallthrough: true }));

  app.use('/api', apiLimiter, routes);

  app.get('/', (_req, res) =>
    res.json({ success: true, data: { name: 'Dayedes API', version: 1, health: '/api/health' } }),
  );

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp;
