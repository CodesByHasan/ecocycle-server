import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES, USER_STATUSES } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { User } from '../user/user.model';
import { INotification, NotificationType } from './notification.interface';
import { Notification } from './notification.model';

export interface NotificationPayload {
  type: NotificationType;
  title: string;
  message: string;
  requestId?: string;
}

const write = async (documents: Record<string, unknown>[]): Promise<void> => {
  if (documents.length === 0) return;
  try {
    await Notification.insertMany(documents as never);
  } catch (error) {
    // A notification failure must never fail the business action that triggered it.
    console.error('Notification write failed:', error instanceof Error ? error.message : error);
  }
};

const notifyUser = (userId: string, payload: NotificationPayload): Promise<void> =>
  write([{ ...payload, userId, requestId: payload.requestId ?? null }]);

const notifyAdmins = async (payload: NotificationPayload): Promise<void> => {
  try {
    const admins = await User.find({ role: USER_ROLES.ADMIN, status: USER_STATUSES.ACTIVE }).select('_id').lean();
    await write(admins.map((admin) => ({ ...payload, userId: admin._id, requestId: payload.requestId ?? null })));
  } catch (error) {
    console.error('Admin notification failed:', error instanceof Error ? error.message : error);
  }
};

const toResponse = (item: INotification & { _id: Types.ObjectId }) => ({
  _id: item._id.toString(),
  type: item.type,
  title: item.title,
  message: item.message,
  requestId: item.requestId ? item.requestId.toString() : null,
  isRead: item.isRead,
  createdAt: item.createdAt ?? null,
});

/** Latest 20 plus the unread total. Plain polling is enough: real-time is not required. */
const listMine = async (userId: string) => {
  const owner = new Types.ObjectId(userId);
  const [items, unreadCount] = await Promise.all([
    Notification.find({ userId: owner }).sort({ createdAt: -1 }).limit(20).lean(),
    Notification.countDocuments({ userId: owner, isRead: false }),
  ]);
  return { items: items.map((item) => toResponse(item as INotification & { _id: Types.ObjectId })), unreadCount };
};

const markRead = async (userId: string, id: string): Promise<void> => {
  const result = await Notification.updateOne({ _id: id, userId }, { $set: { isRead: true } });
  if (result.matchedCount === 0) throw new AppError(404, 'Notification not found', ERROR_CODES.NOT_FOUND);
};

const markAllRead = async (userId: string): Promise<void> => {
  await Notification.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
};

export const NotificationService = { notifyUser, notifyAdmins, listMine, markRead, markAllRead };
