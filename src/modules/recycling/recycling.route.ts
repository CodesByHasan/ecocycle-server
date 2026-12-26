import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendPaginated } from '../../utils/pagination';
import { sendResponse } from '../../utils/sendResponse';
import { OwnListQuery, ownListQuerySchema } from '../request/request.validation';
import { RecyclingService } from './recycling.service';
import { RecyclingRecordInput, recordParamsSchema, recyclingRecordSchema, requestIdParamSchema } from './recycling.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.OPERATOR));

const actorOf = (user: NonNullable<Express.Request['user']>) => ({ id: user.id, role: user.role });

router.get(
  '/',
  validateRequest({ query: zodValidator(ownListQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await RecyclingService.list(req.user!.id, req.validated?.query as OwnListQuery);
    sendPaginated(res, 'Recycling requests retrieved successfully', result);
  })
);

// Must stay above "/:requestId".
router.get(
  '/centers',
  catchAsync(async (_req, res) => {
    const data = await RecyclingService.listCenters();
    sendResponse(res, { statusCode: 200, message: 'Recycling centers retrieved successfully', data });
  })
);

router.get(
  '/:requestId',
  validateRequest({ params: zodValidator(requestIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { requestId } = req.validated?.params as { requestId: string };
    const data = await RecyclingService.detail(req.user!.id, requestId);
    sendResponse(res, { statusCode: 200, message: 'Recycling details retrieved successfully', data });
  })
);

router.patch(
  '/:requestId/categories/:categoryId',
  validateRequest({ params: zodValidator(recordParamsSchema), body: zodValidator(recyclingRecordSchema) }),
  catchAsync(async (req, res) => {
    const { requestId, categoryId } = req.validated?.params as { requestId: string; categoryId: string };
    const data = await RecyclingService.saveRecord(req.user!.id, requestId, categoryId, req.validated?.body as RecyclingRecordInput);
    sendResponse(res, { statusCode: 200, message: 'Recycling record saved', data });
  })
);

router.post(
  '/:requestId/complete',
  validateRequest({ params: zodValidator(requestIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { requestId } = req.validated?.params as { requestId: string };
    const data = await RecyclingService.complete(actorOf(req.user!), requestId);
    sendResponse(res, { statusCode: 200, message: 'Request completed', data });
  })
);

export const RecyclingRoutes = router;
