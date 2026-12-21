import mongoose, { Schema } from 'mongoose';
import { INotification, NOTIFICATION_TYPES } from './notification.interface';

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 500 },
    requestId: { type: Schema.Types.ObjectId, ref: 'CollectionRequest', default: null },
    isRead: { type: Boolean, required: true, default: false },
  },
  { collection: 'notifications', timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
