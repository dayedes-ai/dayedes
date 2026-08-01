import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { nanoid } from 'nanoid';
import env, { isS3Configured } from '../config/env.js';
import logger from '../config/logger.js';
import ApiError from '../utils/apiError.js';
import { UPLOAD_LIMITS } from '../config/constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Where the local-disk fallback writes when S3 is not configured.
 *
 * Serverless platforms (Vercel, Lambda) mount the deployment read-only and only
 * allow writes under the OS temp dir, so `mkdir <app>/uploads` fails with EROFS
 * and takes the whole process down at boot. Detect those runtimes and use tmp
 * instead — ephemeral either way, and S3 is the answer for anything persistent.
 * `UPLOAD_DIR` overrides both (e.g. a mounted volume).
 */
const isEphemeralFs = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DEFAULT_UPLOAD_ROOT = isEphemeralFs
  ? path.join(os.tmpdir(), 'dayedes-uploads')
  : path.resolve(__dirname, '../../uploads');
export const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || DEFAULT_UPLOAD_ROOT);
export const LOCAL_MOUNT = '/static';
const LOCAL_PUT_PATH = '/api/uploads/local';
const PRESIGN_TTL_SECONDS = 15 * 60;

let client = null;
function s3() {
  if (!client) {
    client = new S3Client({
      region: env.AWS_REGION,
      credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
    });
  }
  return client;
}

export const storageMode = () => (isS3Configured() ? 's3' : 'local');
export const storageStatus = () => (isS3Configured() ? 'configured' : 'disabled');

const baseUrl = () => (env.PUBLIC_BASE_URL || `http://localhost:${env.PORT}`).replace(/\/+$/, '');

/** The one place that decides what a public asset URL looks like. */
export function publicUrlFor(key) {
  if (isS3Configured()) {
    const base = env.S3_PUBLIC_BASE_URL || `https://${env.S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com`;
    return `${base.replace(/\/+$/, '')}/${key}`;
  }
  return `${baseUrl()}${LOCAL_MOUNT}/${key}`;
}

export function safeFilename(filename = 'file') {
  const ext = path.extname(filename).toLowerCase().slice(0, 10) || '';
  const stem = path
    .basename(filename, path.extname(filename))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${stem || 'file'}-${nanoid(8)}${ext}`;
}

export function buildKey(filename, folder = 'products') {
  const cleanFolder = String(folder || 'products').replace(/[^a-z0-9/_-]/gi, '').replace(/^\/+|\/+$/g, '') || 'products';
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  return `${cleanFolder}/${stamp}/${safeFilename(filename)}`;
}

export function assertUploadAllowed({ contentType, size, filename }) {
  if (!UPLOAD_LIMITS.mimeTypes.includes(contentType)) {
    throw ApiError.validation(`Unsupported file type for "${filename}"`, [
      { field: 'contentType', message: `Allowed types: ${UPLOAD_LIMITS.mimeTypes.join(', ')}` },
    ]);
  }
  if (Number(size) > UPLOAD_LIMITS.maxFileSize) {
    throw ApiError.validation(`"${filename}" is larger than 10 MB`, [{ field: 'size', message: 'Maximum file size is 10 MB' }]);
  }
}

/* ------------------------------------------------------------------ *
 * Local-disk signing — lets the local fallback accept the exact same
 * `PUT uploadUrl` the S3 path uses, so the admin never branches.
 * ------------------------------------------------------------------ */
export function signLocalKey(key, expiresAt) {
  return crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(`${key}:${expiresAt}`).digest('hex').slice(0, 32);
}

export function verifyLocalSignature(key, expires, signature) {
  if (!key || !expires || !signature) return false;
  if (Number(expires) < Date.now()) return false;
  const expected = signLocalKey(key, expires);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Presigned PUT (S3) or signed local PUT — identical response shape. */
export async function presignUpload({ filename, contentType, size, folder = 'products' }) {
  assertUploadAllowed({ filename, contentType, size });
  const key = buildKey(filename, folder);

  if (isS3Configured()) {
    const command = new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ContentType: contentType,
      ContentLength: Number(size) || undefined,
    });
    const uploadUrl = await getSignedUrl(s3(), command, { expiresIn: PRESIGN_TTL_SECONDS });
    return { key, uploadUrl, publicUrl: publicUrlFor(key), method: 'PUT', headers: { 'Content-Type': contentType }, storage: 's3' };
  }

  const expires = Date.now() + PRESIGN_TTL_SECONDS * 1000;
  const signature = signLocalKey(key, expires);
  const uploadUrl = `${baseUrl()}${LOCAL_PUT_PATH}/${key}?expires=${expires}&signature=${signature}`;
  return { key, uploadUrl, publicUrl: publicUrlFor(key), method: 'PUT', headers: { 'Content-Type': contentType }, storage: 'local' };
}

/** Server-side write used by the multipart fallback and the local PUT route. */
export async function putObject({ key, body, contentType }) {
  if (isS3Configured()) {
    await s3().send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }));
  } else {
    const target = path.join(UPLOAD_ROOT, key);
    if (!target.startsWith(UPLOAD_ROOT)) throw ApiError.validation('Invalid upload path');
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, body);
  }
  return { key, url: publicUrlFor(key), storage: storageMode() };
}

export async function deleteObject(key) {
  if (!key) return false;
  try {
    if (isS3Configured()) {
      await s3().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
    } else {
      const target = path.join(UPLOAD_ROOT, key);
      if (!target.startsWith(UPLOAD_ROOT)) return false;
      await fs.rm(target, { force: true });
    }
    return true;
  } catch (err) {
    logger.warn('object delete failed', { key, message: err.message });
    return false;
  }
}

export async function ensureUploadRoot() {
  if (isS3Configured()) return;
  try {
    await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  } catch (error) {
    // A read-only filesystem must not stop the API from serving; uploads will
    // fail with a clear error at call time instead of killing boot.
    logger.warn('local upload directory unavailable — configure S3 for media', {
      path: UPLOAD_ROOT,
      code: error.code,
    });
  }
}

export default {
  presignUpload,
  putObject,
  deleteObject,
  publicUrlFor,
  buildKey,
  storageMode,
  storageStatus,
  ensureUploadRoot,
  verifyLocalSignature,
  assertUploadAllowed,
  UPLOAD_ROOT,
  LOCAL_MOUNT,
};
