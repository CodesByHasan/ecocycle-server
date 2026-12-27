import { Request, Response } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { AuthService } from './auth.service';
import { UpdateMeInput } from './auth.validation';

const getMe = catchAsync(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED);

  const data = await AuthService.getMe(req.user.id);
  sendResponse(res, { statusCode: 200, message: 'Current user retrieved', data });
});

const updateMe = catchAsync(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED);

  const data = await AuthService.updateMe(req.user.id, req.validated?.body as UpdateMeInput);
  sendResponse(res, { statusCode: 200, message: 'Profile updated successfully', data });
});

export const AuthController = { getMe, updateMe };
