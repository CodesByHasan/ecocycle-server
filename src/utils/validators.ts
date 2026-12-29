import { z } from 'zod';
import { isValidDateOnly } from './date';

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid ID format')
  .transform((value) => value.toLowerCase());

export const idParamSchema = z.object({ id: objectIdSchema }).strict();

export const dateOnlySchema = z.string().trim().refine(isValidDateOnly, 'Use the YYYY-MM-DD date format');

const ALLOWED_IMAGE_HOSTS = new Set(['res.cloudinary.com', 'images.pexels.com']);

/** Only HTTPS images from our upload provider (or the seeded category photos) are accepted. */
export const imageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.has(url.hostname);
    } catch {
      return false;
    }
  }, 'Image must be an uploaded HTTPS image');

const BD_PHONE_REGEX = /^(?:\+?88)?(01[3-9]\d{8})$/;

export const bdPhoneSchema = z
  .string()
  .trim()
  .regex(BD_PHONE_REGEX, 'Must be a valid Bangladesh mobile number (e.g. 017XXXXXXXX)')
  .transform((value) => `+88${BD_PHONE_REGEX.exec(value)?.[1] ?? value}`);
