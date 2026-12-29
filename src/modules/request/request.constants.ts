export const REQUEST_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
  'SCHEDULED',
  'COLLECTED',
  'AWAITING_PAYMENT',
  'PAID',
  'COMPLETED',
  'CANCELLED',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const PAYMENT_STATUSES = ['UNPAID', 'PENDING', 'PAID', 'FAILED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const TIME_SLOTS = ['08:00-12:00', '12:00-16:00', '16:00-20:00'] as const;
export type TimeSlot = (typeof TIME_SLOTS)[number];

export const CUSTOMER_CANCELLABLE: readonly RequestStatus[] = ['REQUESTED', 'APPROVED', 'SCHEDULED'];
export const ADMIN_REJECTABLE: readonly RequestStatus[] = ['REQUESTED', 'APPROVED', 'SCHEDULED'];
export const ADMIN_CANCELLABLE: readonly RequestStatus[] = ['REQUESTED', 'APPROVED', 'SCHEDULED'];
export const ADMIN_REASSIGNABLE: readonly RequestStatus[] = ['APPROVED', 'SCHEDULED'];
export const OPERATOR_SCHEDULABLE: readonly RequestStatus[] = ['APPROVED', 'SCHEDULED'];
export const OPERATOR_COLLECTABLE: readonly RequestStatus[] = ['SCHEDULED'];
export const COLLECTED_STATUSES: readonly RequestStatus[] = ['COLLECTED', 'AWAITING_PAYMENT', 'PAID', 'COMPLETED'];

export const REQUEST_SORTS = [
  'createdAt',
  '-createdAt',
  'estimatedFee',
  '-estimatedFee',
  'pickup.preferredDate',
  '-pickup.preferredDate',
] as const;
