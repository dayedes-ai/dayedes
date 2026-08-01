import { z } from 'zod';
import Media from '../../models/Media.js';
import asyncHandler from '../../middleware/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { ok, created } from '../../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import s3, { presignUpload, putObject, deleteObject, buildKey, publicUrlFor, storageMode } from '../../services/s3.service.js';
import { record } from '../../services/activity.service.js';
import { UPLOAD_LIMITS } from '../../config/constants.js';

export const schemas = {
  presign: z.object({
    files: z
      .array(
        z.object({
          filename: z.string().min(1).max(300),
          contentType: z.string().min(1).max(120),
          size: z.coerce.number().int().min(1).max(UPLOAD_LIMITS.maxFileSize),
        }),
      )
      .min(1, 'Provide at least one file')
      .max(UPLOAD_LIMITS.maxFiles, `A maximum of ${UPLOAD_LIMITS.maxFiles} files per request`),
    folder: z.string().max(60).optional().default('products'),
  }),
  remove: z.object({ key: z.string().min(1) }),
};

/** Presigned PUT URLs — S3 when configured, signed local URLs otherwise. */
export const presign = asyncHandler(async (req, res) => {
  const { files, folder } = req.body;
  const results = [];
  for (const file of files) {
    // eslint-disable-next-line no-await-in-loop
    const signed = await presignUpload({ ...file, folder });
    // eslint-disable-next-line no-await-in-loop
    await Media.create({
      key: signed.key,
      url: signed.publicUrl,
      filename: file.filename,
      folder,
      size: file.size,
      contentType: file.contentType,
      storage: storageMode(),
      uploadedBy: req.user._id,
      status: 'pending',
    });
    results.push(signed);
  }
  await record(req, 'media.presigned', 'media', '', { count: results.length, folder });
  return ok(res, results);
});

/** Multipart fallback — always available, used when S3 is not configured. */
export const direct = asyncHandler(async (req, res) => {
  const collected = Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat();
  const files = collected.length ? collected : req.file ? [req.file] : [];
  if (!files.length) throw ApiError.validation('No file was uploaded.');
  const folder = req.body?.folder || 'products';

  const results = [];
  for (const file of files) {
    s3.assertUploadAllowed({ filename: file.originalname, contentType: file.mimetype, size: file.size });
    const key = buildKey(file.originalname, folder);
    // eslint-disable-next-line no-await-in-loop
    await putObject({ key, body: file.buffer, contentType: file.mimetype });
    // eslint-disable-next-line no-await-in-loop
    const media = await Media.findOneAndUpdate(
      { key },
      {
        key,
        url: publicUrlFor(key),
        filename: file.originalname,
        folder,
        size: file.size,
        contentType: file.mimetype,
        storage: storageMode(),
        uploadedBy: req.user._id,
        status: 'available',
      },
      { upsert: true, new: true },
    );
    results.push(media.toPublic());
  }
  await record(req, 'media.uploaded', 'media', '', { count: results.length, folder });
  return created(res, results);
});

/** Called by the client once a presigned PUT has completed. */
export const confirm = asyncHandler(async (req, res) => {
  const media = await Media.findOneAndUpdate({ key: req.body.key }, { status: 'available' }, { new: true });
  if (!media) throw ApiError.notFound('That upload is not on record.');
  return ok(res, media.toPublic());
});

export const remove = asyncHandler(async (req, res) => {
  const { key } = req.body;
  await deleteObject(key);
  await Media.deleteOne({ key });
  await record(req, 'media.deleted', 'media', key);
  return ok(res, { deleted: true, key });
});

export const library = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 40 });
  const filter = { status: 'available' };
  if (req.query.folder) filter.folder = req.query.folder;
  const [media, total] = await Promise.all([
    Media.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Media.countDocuments(filter),
  ]);
  return ok(res, media.map((m) => m.toPublic()), buildMeta({ page, limit, total }));
});

export default { schemas, presign, direct, confirm, remove, library };
