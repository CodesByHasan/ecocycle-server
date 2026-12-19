import { Request, Response } from 'express';
import { getDatabaseStatus } from '../../config/db';
import { ERROR_CODES } from '../../constants/errorCodes';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';

const checkHealth = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const db = getDatabaseStatus();

  if (!db.isConnected) {
    res.status(503).json({
      success: false,
      message: 'Service unavailable: database disconnected',
      error: { code: ERROR_CODES.SERVICE_UNAVAILABLE, requestId: req.requestId ?? 'unknown' },
      data: { status: 'DOWN', database: db.status, timestamp: new Date().toISOString() },
    });
    return;
  }

  sendResponse(res, {
    statusCode: 200,
    message: 'Service is healthy',
    data: { status: 'UP', database: db.status, timestamp: new Date().toISOString() },
  });
});

export const HealthController = { checkHealth };
