import mongoose from 'mongoose';
import { User } from '../modules/user/user.model';

const buildUserIdFilter = (userId: string): Record<string, unknown> => {
  const ids: unknown[] = [userId];
  if (mongoose.isValidObjectId(userId)) ids.push(new mongoose.Types.ObjectId(userId));
  return { userId: { $in: ids } };
};

/** Better Auth may store userId as a string or an ObjectId, so both are removed. */
export const deleteUserSessions = async (userId: string): Promise<void> => {
  const db = mongoose.connection.db;
  if (!db) return;
  await db.collection('sessions').deleteMany(buildUserIdFilter(userId));
};

/** Removes the user, accounts and sessions. Used for rollback and for deleting unused operators. */
export const deleteAuthUserRecords = async (userId: string): Promise<void> => {
  const db = mongoose.connection.db;
  if (!db) return;

  const filter = buildUserIdFilter(userId);
  await Promise.all([
    db.collection('sessions').deleteMany(filter),
    db.collection('accounts').deleteMany(filter),
    mongoose.isValidObjectId(userId) ? User.deleteOne({ _id: new mongoose.Types.ObjectId(userId) }) : Promise.resolve(),
  ]);
};
