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
import { CustomerRequestService } from './request.customer.service';
import {
  CancelRequestInput,
  CreateRequestInput,
  OwnListQuery,
  cancelRequestSchema,
  createRequestSchema,
  ownListQuerySchema,
  payRequestSchema,
} from './request.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.CUSTOMER));

router.post(
  '/',
  validateRequest({ body: zodValidator(createRequestSchema) }),
  catchAsync(async (req, res) => {
    const data = await CustomerRequestService.create(req.user!, req.validated?.body as CreateRequestInput);
    sendResponse(res, { statusCode: 201, message: 'Collection request submitted successfully', data });
  })
);

router.get(
  '/my',
  validateRequest({ query: zodValidator(ownListQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await CustomerRequestService.listMine(req.user!.id, req.validated?.query as OwnListQuery);
    sendPaginated(res, 'Your collection requests retrieved successfully', result);
  })
);

router.get(
  '/my/:id',
  validateRequest({ params: zodValidator(idParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await CustomerRequestService.getMine(req.user!.id, id);
    sendResponse(res, { statusCode: 200, message: 'Collection request retrieved successfully', data });
  })
);

router.patch(
  '/my/:id/cancel',
  validateRequest({ params: zodValidator(idParamSchema), body: zodValidator(cancelRequestSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await CustomerRequestService.cancel(req.user!, id, req.validated?.body as CancelRequestInput);
    sendResponse(res, { statusCode: 200, message: 'Collection request cancelled', data });
  })
);

router.patch(
  '/my/:id/pay',
  validateRequest({ params: zodValidator(idParamSchema), body: zodValidator(payRequestSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await CustomerRequestService.pay(req.user!, id);
    sendResponse(res, { statusCode: 200, message: 'Payment recorded successfully', data });
  })
);

export const RequestRoutes = router;
