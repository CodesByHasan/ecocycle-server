import { Types } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'REQUEST_CREATED',
  'REQUEST_APPROVED',
  'REQUEST_ASSIGNED',
  'REQUEST_REJECTED',
  'REQUEST_CANCELLED',
  'PICKUP_SCHEDULED',
  'WASTE_COLLECTED',
  'PAYMENT_READY',
  'PAYMENT_COMPLETED',
  'RECYCLING_COMPLETED',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface INotification {
  _id?: Types.ObjectId;
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  requestId: Types.ObjectId | null;
  isRead: boolean;
  createdAt?: Date;
}
