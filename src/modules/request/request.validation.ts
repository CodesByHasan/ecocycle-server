import { z } from 'zod';
import { todayInDhaka } from '../../utils/date';
import { paginationShape } from '../../utils/pagination';
import { dateOnlySchema, imageUrlSchema, objectIdSchema } from '../../utils/validators';
import { PAYMENT_STATUSES, REQUEST_SORTS, REQUEST_STATUSES, TIME_SLOTS } from './request.constants';

const itemSchema = z
  .object({
    categoryId: objectIdSchema,
    estimatedWeightKg: z.number().min(0.1, 'Minimum weight is 0.1 kg').max(1000, 'Maximum weight is 1000 kg'),
    description: z.string().trim().max(300).optional(),
    imageUrl: imageUrlSchema.optional(),
  })
  .strict();

// Prices, names, fees, status and customer details are never accepted from the client.
export const createRequestSchema = z
  .object({
    items: z.array(itemSchema).min(1, 'Select at least one waste category').max(10),
    pickup: z
      .object({
        address: z.string().trim().min(5, 'Address must be at least 5 characters').max(250),
        areaId: objectIdSchema,
        preferredDate: dateOnlySchema,
        preferredTimeSlot: z.enum(TIME_SLOTS),
        instructions: z.string().trim().max(500).optional(),
      })
      .strict(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.items.forEach((item, index) => {
      if (seen.has(item.categoryId)) {
        ctx.addIssue({ code: 'custom', path: ['items', index, 'categoryId'], message: 'Each category can only be selected once' });
      }
      seen.add(item.categoryId);
    });

    if (value.pickup.preferredDate < todayInDhaka()) {
      ctx.addIssue({ code: 'custom', path: ['pickup', 'preferredDate'], message: 'Preferred date cannot be in the past' });
    }
  });

const listShape = {
  ...paginationShape,
  search: z.string().trim().max(100).optional(),
  status: z.enum(REQUEST_STATUSES).optional(),
  sort: z.enum(REQUEST_SORTS).default('-createdAt'),
  fromDate: dateOnlySchema.optional(),
  toDate: dateOnlySchema.optional(),
};

/** Customer and operator lists: ownership comes from the session, never the query. */
export const ownListQuerySchema = z.object(listShape).strict();

export const adminListQuerySchema = z
  .object({
    ...listShape,
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    operatorId: objectIdSchema.optional(),
    areaId: objectIdSchema.optional(),
  })
  .strict();

export const cancelRequestSchema = z.object({ reason: z.string().trim().max(300).optional() }).strict();
export const payRequestSchema = z.object({}).strict();

export const assignOperatorSchema = z.object({ operatorId: objectIdSchema }).strict();

export const rejectRequestSchema = z
  .object({ reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500) })
  .strict();

export const scheduleSchema = z
  .object({ date: dateOnlySchema, timeSlot: z.enum(TIME_SLOTS) })
  .strict()
  .refine((value) => value.date >= todayInDhaka(), { message: 'Pickup date cannot be in the past', path: ['date'] });

export const collectSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            categoryId: objectIdSchema,
            actualWeightKg: z.number().positive('Weight must be greater than 0').max(10000, 'Weight is too large'),
          })
          .strict()
      )
      .min(1)
      .max(10),
    notes: z.string().trim().max(500).optional(),
    proofImageUrl: imageUrlSchema.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.items.forEach((item, index) => {
      if (seen.has(item.categoryId)) {
        ctx.addIssue({ code: 'custom', path: ['items', index, 'categoryId'], message: 'Duplicate category' });
      }
      seen.add(item.categoryId);
    });
  });

export const recycleRequestSchema = z
  .object({
    recycledWeightKg: z.number().min(0, 'Recycled weight cannot be negative').max(100000, 'Recycled weight is too large'),
    centerId: objectIdSchema,
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type OwnListQuery = z.infer<typeof ownListQuerySchema>;
export type AdminListQuery = z.infer<typeof adminListQuerySchema>;
export type CancelRequestInput = z.infer<typeof cancelRequestSchema>;
export type PayRequestInput = z.infer<typeof payRequestSchema>;
export type AssignOperatorInput = z.infer<typeof assignOperatorSchema>;
export type RejectRequestInput = z.infer<typeof rejectRequestSchema>;
export type ScheduleInput = z.infer<typeof scheduleSchema>;
export type CollectInput = z.infer<typeof collectSchema>;
export type RecycleRequestInput = z.infer<typeof recycleRequestSchema>;
