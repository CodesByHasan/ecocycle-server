import { z } from 'zod';
import { USER_STATUSES } from '../../constants/roles';
import { paginationShape } from '../../utils/pagination';
import { bdPhoneSchema, objectIdSchema } from '../../utils/validators';

const nameSchema = z.string().trim().min(2, 'Name must be at least 2 characters').max(100);
const emailSchema = z.string().trim().toLowerCase().email('Must be a valid email address').max(254);
const passwordSchema = z.string().min(8, 'Password must be at least 8 characters').max(128);

export const createOperatorSchema = z
  .object({ name: nameSchema, email: emailSchema, password: passwordSchema, phone: bdPhoneSchema })
  .strict();

export const updateOperatorSchema = z
  .object({ name: nameSchema.optional(), phone: bdPhoneSchema.optional() })
  .strict()
  .refine((value) => value.name !== undefined || value.phone !== undefined, {
    message: 'At least one of name or phone must be provided',
    path: ['body'],
  });

export const updateOperatorStatusSchema = z.object({ status: z.enum(USER_STATUSES) }).strict();

export const operatorIdParamsSchema = z.object({ id: objectIdSchema }).strict();

export const listOperatorsQuerySchema = z
  .object({
    ...paginationShape,
    search: z.string().trim().max(100).optional(),
    status: z.enum(USER_STATUSES).optional(),
    sort: z.enum(['createdAt', '-createdAt', 'name', '-name']).default('-createdAt'),
  })
  .strict();

export type CreateOperatorInput = z.infer<typeof createOperatorSchema>;
export type UpdateOperatorInput = z.infer<typeof updateOperatorSchema>;
export type UpdateOperatorStatusInput = z.infer<typeof updateOperatorStatusSchema>;
export type ListOperatorsQuery = z.infer<typeof listOperatorsQuerySchema>;
