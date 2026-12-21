import { Router } from 'express';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { AreaService } from './area.service';
import { ListPublicAreasQuery, listPublicAreasQuerySchema } from './area.validation';

const router = Router();

router.get(
  '/',
  validateRequest({ query: zodValidator(listPublicAreasQuerySchema) }),
  catchAsync(async (req, res) => {
    const data = await AreaService.listPublic(req.validated?.query as ListPublicAreasQuery);
    sendResponse(res, { statusCode: 200, message: 'Service areas retrieved successfully', data });
  })
);

export const AreaRoutes = router;
