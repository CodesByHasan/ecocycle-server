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
import { PaymentQueryService } from './payment.query.service';
import { PaymentService } from './payment.service';
import { CheckoutInput, ListPaymentsQuery, checkoutSchema, listPaymentsQuerySchema, sessionIdParamSchema } from './payment.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.CUSTOMER));

router.post(
  '/checkout',
  validateRequest({ body: zodValidator(checkoutSchema) }),
  catchAsync(async (req, res) => {
    const { requestId } = req.validated?.body as CheckoutInput;
    const data = await PaymentService.initiateCheckout(req.user!, requestId);
    sendResponse(res, { statusCode: 200, message: data.paid ? 'Payment completed' : 'Checkout session ready', data });
  })
);

router.post(
  '/requests/:id/abandon',
  validateRequest({ params: zodValidator(idParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await PaymentService.abandonCheckout(req.user!.id, id);
    sendResponse(res, { statusCode: 200, message: 'Checkout closed', data });
  })
);

router.post(
  '/session/:sessionId/verify',
  validateRequest({ params: zodValidator(sessionIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { sessionId } = req.validated?.params as { sessionId: string };
    const data = await PaymentService.verifySession(req.user!.id, sessionId);
    sendResponse(res, { statusCode: 200, message: 'Payment status synchronised', data });
  })
);

router.get(
  '/session/:sessionId',
  validateRequest({ params: zodValidator(sessionIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { sessionId } = req.validated?.params as { sessionId: string };
    const data = await PaymentService.getBySession(req.user!.id, sessionId);
    sendResponse(res, { statusCode: 200, message: 'Payment retrieved successfully', data });
  })
);

router.get(
  '/history',
  validateRequest({ query: zodValidator(listPaymentsQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await PaymentQueryService.listMine(req.user!.id, req.validated?.query as ListPaymentsQuery);
    sendPaginated(res, 'Your payments retrieved successfully', result);
  })
);

router.get(
  '/history/:id',
  validateRequest({ params: zodValidator(idParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await PaymentQueryService.getMine(req.user!.id, id);
    sendResponse(res, { statusCode: 200, message: 'Payment retrieved successfully', data });
  })
);

export const PaymentRoutes = router;
