import { z } from 'zod';
import { paginationShape } from '../../utils/pagination';
import { objectIdSchema } from '../../utils/validators';

const areaShape = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  city: z.string().trim().min(2, 'City or district is required').max(80),
  description: z.string().trim().max(300),
  isActive: z.boolean(),
};

export const createAreaSchema = z
  .object({ ...areaShape, description: areaShape.description.default(''), isActive: areaShape.isActive.default(true) })
  .strict();

export const updateAreaSchema = z
  .object(areaShape)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to update' });

export const listPublicAreasQuerySchema = z
  .object({ city: z.string().trim().max(80).optional() })
  .strict();

export const adminListAreasQuerySchema = z
  .object({
    ...paginationShape,
    search: z.string().trim().max(100).optional(),
    status: z.enum(['active', 'inactive']).optional(),
    sort: z.enum(['name', '-name', 'city', '-city', 'createdAt', '-createdAt']).default('city'),
  })
  .strict();

export const areaIdParamSchema = z.object({ id: objectIdSchema }).strict();

export type CreateAreaInput = z.infer<typeof createAreaSchema>;
export type UpdateAreaInput = z.infer<typeof updateAreaSchema>;
export type ListPublicAreasQuery = z.infer<typeof listPublicAreasQuerySchema>;
export type AdminListAreasQuery = z.infer<typeof adminListAreasQuerySchema>;
