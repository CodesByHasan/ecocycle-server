import mongoose, { Schema } from 'mongoose';
import { USER_ROLES, USER_STATUSES } from '../../constants/roles';
import { IUser } from './user.interface';

// Same `users` collection Better Auth writes to (usePlural: true).
const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    emailVerified: { type: Boolean, required: true, default: false },
    image: { type: String, default: null },
    phone: { type: String, default: null, trim: true },
    role: { type: String, enum: Object.values(USER_ROLES), required: true, default: USER_ROLES.CUSTOMER },
    status: { type: String, enum: Object.values(USER_STATUSES), required: true, default: USER_STATUSES.ACTIVE },
  },
  { collection: 'users', timestamps: true }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ createdAt: -1 });

export const User = mongoose.model<IUser>('User', userSchema);
