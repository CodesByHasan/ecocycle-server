import { NextFunction, RequestHandler, Request, Response, Router } from 'express';
import multer from 'multer';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES, UserRole } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { AppError } from '../../utils/AppError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { detectImageType, uploadImage } from './upload.service';

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Each purpose has its own folder and the roles allowed to use it.
const PURPOSES: Record<string, { folder: string; roles: UserRole[] }> = {
  category: { folder: 'categories', roles: [USER_ROLES.ADMIN] },
  waste: { folder: 'waste', roles: [USER_ROLES.CUSTOMER] },
  proof: { folder: 'proof', roles: [USER_ROLES.OPERATOR] },
  profile: { folder: 'profiles', roles: [USER_ROLES.CUSTOMER, USER_ROLES.OPERATOR, USER_ROLES.ADMIN] },
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(new AppError(400, 'Only JPEG, PNG or WebP images are allowed', ERROR_CODES.VALIDATION_ERROR));
  },
});

const guardPurpose: RequestHandler = (req: Request, _res: Response, next: NextFunction): void => {
  const purpose = PURPOSES[String(req.query.purpose ?? '')];
  if (!purpose) {
    next(new AppError(400, 'A valid upload purpose is required', ERROR_CODES.VALIDATION_ERROR));
    return;
  }
  if (!req.user || !purpose.roles.includes(req.user.role)) {
    next(new AppError(403, 'You cannot upload images for this purpose', ERROR_CODES.FORBIDDEN));
    return;
  }
  next();
};

const receiveFile: RequestHandler = (req, res, next) => {
  upload.single('file')(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE' ? 'Image must be 3 MB or smaller' : error.message;
      next(new AppError(400, message, ERROR_CODES.VALIDATION_ERROR));
      return;
    }
    next(error);
  });
};

const router = Router();

router.post(
  '/image',
  authenticate,
  guardPurpose,
  receiveFile,
  catchAsync(async (req, res) => {
    if (!req.file || !detectImageType(req.file.buffer)) {
      throw new AppError(400, 'A valid JPEG, PNG or WebP image is required', ERROR_CODES.VALIDATION_ERROR);
    }

    const folder = PURPOSES[String(req.query.purpose)].folder;
    const data = await uploadImage(req.file.buffer, folder);
    sendResponse(res, { statusCode: 201, message: 'Image uploaded successfully', data });
  })
);

export const UploadRoutes = router;
