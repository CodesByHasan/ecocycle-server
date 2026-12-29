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
import { AdminRequestService } from './request.admin.service';
import {
  AdminListQuery,
  AssignOperatorInput,
  CancelRequestInput,
  RejectRequestInput,
  adminListQuerySchema,
  assignOperatorSchema,
  cancelRequestSchema,
  rejectRequestSchema,
} from './request.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN));

const actorOf = (user: NonNullable<Express.Request['user']>) => ({ id: user.id, role: user.role });

router.get(
  '/',
  validateRequest({ query: zodValidator(adminListQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await AdminRequestService.list(req.validated?.query as AdminListQuery);
    sendPaginated(res, 'Collection requests retrieved successfully', result);
  })
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(idParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await AdminRequestService.get(id);
    sendResponse(res, { statusCode: 200, message: 'Collection request retrieved successfully', data });
  })
);

router.patch(
  '/:id/approve',
  validateRequest({ params: zodValidator(idParamSchema), body: zodValidator(assignOperatorSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const { operatorId } = req.validated?.body as AssignOperatorInput;
    const data = await AdminRequestService.approve(id, operatorId, actorOf(req.user!));
    sendResponse(res, { statusCode: 200, message: 'Request approved and operator assigned', data });
  })
);

router.patch(
  '/:id/reject',
  validateRequest({ params: zodValidator(idParamSchema), body: zodValidator(rejectRequestSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await AdminRequestService.reject(id, req.validated?.body as RejectRequestInput, actorOf(req.user!));
    sendResponse(res, { statusCode: 200, message: 'Request rejected', data });
  })
);

router.patch(
  '/:id/reassign',
  validateRequest({ params: zodValidator(idParamSchema), body: zodValidator(assignOperatorSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const { operatorId } = req.validated?.body as AssignOperatorInput;
    const data = await AdminRequestService.reassign(id, operatorId, actorOf(req.user!));
    sendResponse(res, { statusCode: 200, message: 'Operator reassigned', data });
  })
);

router.patch(
  '/:id/cancel',
  validateRequest({ params: zodValidator(idParamSchema), body: zodValidator(cancelRequestSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await AdminRequestService.cancel(id, req.validated?.body as CancelRequestInput, actorOf(req.user!));
    sendResponse(res, { statusCode: 200, message: 'Request cancelled', data });
  })
);

export const AdminRequestRoutes = router;
