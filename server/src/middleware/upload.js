import multer from 'multer';
import ApiError from '../utils/apiError.js';
import { UPLOAD_LIMITS } from '../config/constants.js';

const imageFilter = (_req, file, cb) => {
  if (!UPLOAD_LIMITS.mimeTypes.includes(file.mimetype)) {
    return cb(new ApiError('VALIDATION_ERROR', `Unsupported file type "${file.mimetype}". Allowed: ${UPLOAD_LIMITS.mimeTypes.join(', ')}`));
  }
  return cb(null, true);
};

const csvFilter = (_req, file, cb) => {
  const okMime = ['text/csv', 'application/vnd.ms-excel', 'application/csv', 'text/plain', 'application/octet-stream'];
  if (!okMime.includes(file.mimetype) && !/\.csv$/i.test(file.originalname || '')) {
    return cb(new ApiError('VALIDATION_ERROR', 'Please upload a .csv file'));
  }
  return cb(null, true);
};

/**
 * Images — memory storage, streamed on to S3 or written to disk.
 * Both `files[]` and a single `file` field are accepted so the admin can post
 * either shape without a 415.
 */
export const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: UPLOAD_LIMITS.maxFileSize, files: UPLOAD_LIMITS.maxFiles },
  fileFilter: imageFilter,
}).fields([
  { name: 'files', maxCount: UPLOAD_LIMITS.maxFiles },
  { name: 'file', maxCount: UPLOAD_LIMITS.maxFiles },
]);

export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: UPLOAD_LIMITS.maxFileSize, files: 1 },
  fileFilter: imageFilter,
}).single('file');

/** CSV import — 20 MB ceiling, memory storage. */
export const uploadCsv = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter: csvFilter,
}).single('file');

export default { uploadImages, uploadImage, uploadCsv };
