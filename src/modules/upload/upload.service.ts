import { v2 as cloudinary } from 'cloudinary';
import env from '../../config/env';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';

export { detectImageType } from './upload.utils';

let configured = false;

const ensureConfigured = (): void => {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new AppError(503, 'Image upload is not configured', ERROR_CODES.SERVICE_UNAVAILABLE);
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
};

export const uploadImage = (buffer: Buffer, folder: string): Promise<{ url: string; publicId: string }> => {
  ensureConfigured();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `ecocycle/${folder}`, resource_type: 'image' },
      (error, result) => {
        if (error || !result) {
          console.error('Cloudinary upload failed', {
            message: error?.message ?? 'Cloudinary returned no result',
            http_code: error?.http_code ?? 'unknown',
          });
          reject(new AppError(503, 'Image upload failed. Please try again.', ERROR_CODES.SERVICE_UNAVAILABLE));
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });
};
