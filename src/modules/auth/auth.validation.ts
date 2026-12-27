import { z } from 'zod';
import { bdPhoneSchema, imageUrlSchema } from '../../utils/validators';

// Email and role are not editable: `.strict()` rejects them (and any other extra field).
export const updateMeSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
    phone: bdPhoneSchema.optional(),
    image: imageUrlSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to update' });

export type UpdateMeInput = z.infer<typeof updateMeSchema>;
