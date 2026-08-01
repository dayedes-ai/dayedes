import mongoose from 'mongoose';
import env from './env.js';
import logger from './logger.js';

mongoose.set('strictQuery', true);

let replicaSetCapable = null;

export async function connectDb(uri = env.MONGODB_URI) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
    maxPoolSize: 20,
    autoIndex: !env.isProd,
  });
  logger.info('mongo connected', { host: mongoose.connection.host, name: mongoose.connection.name });
  return mongoose.connection;
}

export async function disconnectDb() {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
  replicaSetCapable = null;
}

export function dbStatus() {
  return ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown';
}

/**
 * Multi-document transactions require a replica set / mongos. Standalone mongod
 * (and some CI setups) cannot use them, so we probe once and cache the answer;
 * callers fall back to guarded conditional updates when this is false.
 */
export async function supportsTransactions() {
  if (replicaSetCapable !== null) return replicaSetCapable;
  if (mongoose.connection.readyState !== 1) return false;
  try {
    const info = await mongoose.connection.db.admin().command({ hello: 1 });
    replicaSetCapable = Boolean(info.setName || info.msg === 'isdbgrid');
  } catch {
    replicaSetCapable = false;
  }
  logger.info(`mongo transactions ${replicaSetCapable ? 'available' : 'unavailable (standalone) — using guarded updates'}`);
  return replicaSetCapable;
}

export default mongoose;
