import { z } from 'zod';
import { paginationShape } from '../../utils/pagination';
import { objectIdSchema } from '../../utils/validators';
import { PAYMENT_ATTEMPT_STATUSES } from './payment.model';

export const checkoutSchema = z.object({ requestId: objectIdSchema }).strict();

export const sessionIdParamSchema = z
  .object({ sessionId: z.string().trim().max(255).regex(/^cs_[A-Za-z0-9_]+$/, 'Invalid session ID') })
  .strict();

// A customerId in the query is rejected: ownership always comes from the session.
export const listPaymentsQuerySchema = z
  .object({
    ...paginationShape,
    search: z.string().trim().max(100).optional(),
    status: z.enum(PAYMENT_ATTEMPT_STATUSES).optional(),
    sort: z.enum(['createdAt', '-createdAt', 'amount', '-amount']).default('-createdAt'),
  })
  .strict();

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
