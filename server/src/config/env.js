import 'dotenv/config';
import { z } from 'zod';

const bool = (def = false) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : ['1', 'true', 'yes', 'on'].includes(v.toLowerCase())));

const csv = (def = []) =>
  z
    .string()
    .optional()
    .transform((v) =>
      v === undefined || v.trim() === ''
        ? def
        : v
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
    );

const optional = z.string().optional().transform((v) => (v && v.trim() !== '' ? v.trim() : undefined));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),

  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/dayedes'),

  JWT_ACCESS_SECRET: z.string().min(8).default('dayedes-dev-access-secret-change-me'),
  JWT_REFRESH_SECRET: z.string().min(8).default('dayedes-dev-refresh-secret-change-me'),
  JWT_ACCESS_EXPIRES: z.string().default('15m'),
  JWT_REFRESH_EXPIRES: z.string().default('30d'),

  CORS_ORIGINS: csv(['http://localhost:5173', 'http://localhost:5174']),
  STOREFRONT_URL: z.string().default('http://localhost:5173'),
  ADMIN_URL: z.string().default('http://localhost:5174'),

  AWS_REGION: z.string().default('ap-south-1'),
  AWS_ACCESS_KEY_ID: optional,
  AWS_SECRET_ACCESS_KEY: optional,
  S3_BUCKET: optional,
  S3_PUBLIC_BASE_URL: optional,

  RAZORPAY_KEY_ID: optional,
  RAZORPAY_KEY_SECRET: optional,
  RAZORPAY_WEBHOOK_SECRET: optional,

  SMTP_HOST: optional,
  SMTP_PORT: optional,
  SMTP_USER: optional,
  SMTP_PASS: optional,
  MAIL_FROM: z.string().default('Dayedes <no-reply@dayedes.com>'),

  SEED_ADMIN_EMAIL: z.string().default('admin@dayedes.com'),
  SEED_ADMIN_PASSWORD: z.string().default('Dayedes@2026'),

  PUBLIC_BASE_URL: optional,
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
  TRUST_PROXY: bool(true),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  // eslint-disable-next-line no-console
  console.error(`Invalid environment configuration:\n${details}`);
  process.exit(1);
}

const raw = parsed.data;

/**
 * The defaults above exist so `npm run dev` works with an empty .env. Every one
 * of them is wrong — and the JWT secrets are actively dangerous — in production,
 * where they are public knowledge in the repository. Refuse to boot rather than
 * silently serving with forgeable tokens or dialling a localhost database that
 * cannot exist on a managed host.
 */
const PRODUCTION_REQUIRED = [
  ['MONGODB_URI', 'mongodb://127.0.0.1:27017/dayedes', 'your MongoDB Atlas connection string'],
  ['JWT_ACCESS_SECRET', 'dayedes-dev-access-secret-change-me', 'a random 64-character secret'],
  ['JWT_REFRESH_SECRET', 'dayedes-dev-refresh-secret-change-me', 'a different random 64-character secret'],
];

if (raw.NODE_ENV === 'production') {
  const unset = PRODUCTION_REQUIRED.filter(([key, devDefault]) => raw[key] === devDefault);
  if (unset.length) {
    const lines = unset.map(([key, , hint]) => `  - ${key} is unset — set it to ${hint}`).join('\n');
    // eslint-disable-next-line no-console
    console.error(
      `Refusing to start in production with development defaults:\n${lines}\n\n` +
        'Generate a secret with:\n' +
        "  node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\"\n",
    );
    process.exit(1);
  }
}

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  isDev: raw.NODE_ENV === 'development',
};

/** True when a real S3 bucket + credentials are present. */
export const isS3Configured = () =>
  Boolean(env.S3_BUCKET && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY && env.AWS_REGION);

/** True when Razorpay keys are present. */
export const isRazorpayConfigured = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

/** True when SMTP is configured (otherwise mail goes to the console transport). */
export const isSmtpConfigured = () => Boolean(env.SMTP_HOST && env.SMTP_PORT);

export default env;
