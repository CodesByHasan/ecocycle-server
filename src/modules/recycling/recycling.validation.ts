import { z } from 'zod';
import { objectIdSchema } from '../../utils/validators';

export const recyclingRecordSchema = z
  .object({
    recyclableKg: z.number().min(0, 'Cannot be negative').max(10000),
    nonRecyclableKg: z.number().min(0, 'Cannot be negative').max(10000),
    centerId: objectIdSchema.optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const requestIdParamSchema = z.object({ requestId: objectIdSchema }).strict();
export const recordParamsSchema = z.object({ requestId: objectIdSchema, categoryId: objectIdSchema }).strict();

export type RecyclingRecordInput = z.infer<typeof recyclingRecordSchema>;
