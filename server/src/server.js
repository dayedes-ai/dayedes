import { createApp } from './app.js';
import env from './config/env.js';
import logger from './config/logger.js';
import { connectDb, disconnectDb, supportsTransactions } from './config/db.js';
import { ensureUploadRoot, storageMode } from './services/s3.service.js';
import { isRazorpayEnabled } from './services/razorpay.service.js';
import Setting from './models/Setting.js';

async function main() {
  await connectDb();
  await supportsTransactions();
  await ensureUploadRoot();
  await Setting.getSingleton();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`Dayedes API listening on :${env.PORT}`, {
      env: env.NODE_ENV,
      storage: storageMode(),
      razorpay: isRazorpayEnabled() ? 'configured' : 'disabled',
    });
  });

  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  // Render sends SIGTERM on deploy/scale-down; finish in-flight work first.
  const shutdown = async (signal) => {
    logger.info(`${signal} received — shutting down`);
    server.close(async () => {
      await disconnectDb();
      logger.info('shutdown complete');
      process.exit(0);
    });
    setTimeout(() => {
      logger.warn('forced shutdown after 10s');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => logger.error('unhandled rejection', { reason: String(reason) }));
  process.on('uncaughtException', (error) => {
    logger.error('uncaught exception', { message: error.message, stack: error.stack });
    process.exit(1);
  });
}

main().catch((error) => {
  logger.error('failed to start', { message: error.message, stack: error.stack });
  process.exit(1);
});
