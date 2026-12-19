import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';

// Day 1 placeholders that prove role protection. Real stats arrive with the dashboards.
const access = (area: string) =>
  catchAsync(async (req: Request, res: Response): Promise<void> => {
    sendResponse(res, {
      statusCode: 200,
      message: `${area} dashboard access granted`,
      data: { role: req.user?.role ?? null },
    });
  });

export const DashboardController = {
  customer: access('Customer'),
  operator: access('Operator'),
  admin: access('Admin'),
};
