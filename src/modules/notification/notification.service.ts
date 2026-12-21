import { USER_ROLES, USER_STATUSES } from '../../constants/roles';
import { User } from '../user/user.model';
import { NotificationType } from './notification.interface';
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

export const NotificationService = { notifyUser, notifyAdmins };
