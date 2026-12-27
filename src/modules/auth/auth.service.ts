import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { User } from '../user/user.model';
import { UpdateMeInput } from './auth.validation';

export interface AuthMeResponse {
  _id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  role: string;
  status: string;
}

const getMe = async (userId: string): Promise<AuthMeResponse> => {
  const user = await User.findById(userId).lean();
  if (!user) throw new AppError(404, 'User not found', ERROR_CODES.NOT_FOUND);

  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    image: user.image ?? null,
    role: user.role,
    status: user.status,
  };
};

const updateMe = async (userId: string, input: UpdateMeInput): Promise<AuthMeResponse> => {
  const updated = await User.findByIdAndUpdate(userId, { $set: input }, { new: true, runValidators: true }).lean();
  if (!updated) throw new AppError(404, 'User not found', ERROR_CODES.NOT_FOUND);
  return getMe(userId);
};

export const AuthService = { getMe, updateMe };
