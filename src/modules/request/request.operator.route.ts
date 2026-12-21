import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendPaginated } from '../../utils/pagination';
import { sendResponse } from '../../utils/sendResponse';
import { idParamSchema } from '../../utils/validators';
import { OperatorRequestService } from './request.operator.service';
import {
  CollectInput,
  OwnListQuery,
  RecycleRequestInput,
  ScheduleInput,
  collectSchema,
  ownListQuerySchema,
  recycleRequestSchema,
  scheduleSchema,
} from './request.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.OPERATOR));

router.get(
  '/',
  validateRequest({ query: zodValidator(ownListQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await OperatorRequestService.list(req.user!.id, req.validated?.query as OwnListQuery);
    sendPaginated(res, 'Assigned requests retrieved successfully', result);
  })
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(idParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorRequestService.get(req.user!.id, id);
    sendResponse(res, { statusCode: 200, message: 'Collection request retrieved successfully', data });
  })
);

router.patch(
  '/:id/schedule',
  validateRequest({ params: zodValidator(idParamSchema), body: zodValidator(scheduleSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorRequestService.schedule({ id: req.user!.id, role: req.user!.role }, id, req.validated?.body as ScheduleInput);
    sendResponse(res, { statusCode: 200, message: 'Pickup scheduled successfully', data });
  })
);

router.patch(
  '/:id/collect',
  validateRequest({ params: zodValidator(idParamSchema), body: zodValidator(collectSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorRequestService.collect({ id: req.user!.id, role: req.user!.role }, id, req.validated?.body as CollectInput);
    sendResponse(res, { statusCode: 200, message: 'Collection recorded and final fee calculated', data });
  })
);

router.patch(
  '/:id/recycle',
  validateRequest({ params: zodValidator(idParamSchema), body: zodValidator(recycleRequestSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorRequestService.recycle(
      { id: req.user!.id, role: req.user!.role },
      id,
      req.validated?.body as RecycleRequestInput
    );
    sendResponse(res, { statusCode: 200, message: 'Recycling processed and request completed', data });
  })
);

export const OperatorRequestRoutes = router;
