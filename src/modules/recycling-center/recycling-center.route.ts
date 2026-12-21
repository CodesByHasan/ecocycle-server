import { Router } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { RecyclingCenterService } from './recycling-center.service';

const router = Router();

// Public: operators choose from these centers while recording recycling.
router.get(
  '/',
  catchAsync(async (_req, res) => {
    const data = await RecyclingCenterService.listActive();
    sendResponse(res, { statusCode: 200, message: 'Recycling centers retrieved successfully', data });
  })
);

export const RecyclingCenterRoutes = router;
