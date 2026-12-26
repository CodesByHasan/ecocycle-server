import { Request, Response } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { DashboardService } from './dashboard.service';

const userId = (req: Request): string => {
  if (!req.user) throw new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED);
  return req.user.id;
};

const customer = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const data = await DashboardService.getCustomerDashboard(userId(req));
  sendResponse(res, { statusCode: 200, message: 'Customer dashboard retrieved successfully', data });
});

const operator = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const data = await DashboardService.getOperatorDashboard(userId(req));
  sendResponse(res, { statusCode: 200, message: 'Operator dashboard retrieved successfully', data });
});

const admin = catchAsync(async (_req: Request, res: Response): Promise<void> => {
  const data = await DashboardService.getAdminDashboard();
  sendResponse(res, { statusCode: 200, message: 'Admin dashboard retrieved successfully', data });
});

export const DashboardController = { customer, operator, admin };
