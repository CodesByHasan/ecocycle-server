import { z } from 'zod';
import { imageUrlSchema, objectIdSchema } from '../../utils/validators';
import { paginationShape } from '../../utils/pagination';

const categoryShape = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60, 'Name is too long'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(500),
  imageUrl: imageUrlSchema,
  acceptedExamples: z.array(z.string().trim().min(1).max(60)).max(10),
  pricePerKg: z.number().min(0, 'Price cannot be negative').max(100_000),
  isActive: z.boolean(),
};

export const createCategorySchema = z
  .object({
    ...categoryShape,
    acceptedExamples: categoryShape.acceptedExamples.default([]),
    isActive: categoryShape.isActive.default(true),
  })
  .strict();

export const updateCategorySchema = z
  .object(categoryShape)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to update' });

export const listPublicCategoriesQuerySchema = z
  .object({ search: z.string().trim().max(100).optional() })
  .strict();

export const adminListCategoriesQuerySchema = z
  .object({
    ...paginationShape,
    search: z.string().trim().max(100).optional(),
    status: z.enum(['active', 'inactive']).optional(),
    sort: z.enum(['name', '-name', 'pricePerKg', '-pricePerKg', 'createdAt', '-createdAt']).default('name'),
  })
  .strict();

export const categoryIdParamSchema = z.object({ id: objectIdSchema }).strict();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListPublicCategoriesQuery = z.infer<typeof listPublicCategoriesQuerySchema>;
export type AdminListCategoriesQuery = z.infer<typeof adminListCategoriesQuerySchema>;
