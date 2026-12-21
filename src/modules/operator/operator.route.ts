import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendPaginated } from '../../utils/pagination';
import { sendResponse } from '../../utils/sendResponse';
import { OperatorService } from './operator.service';
import {
  CreateOperatorInput,
  ListOperatorsQuery,
  UpdateOperatorInput,
  UpdateOperatorStatusInput,
  createOperatorSchema,
  listOperatorsQuerySchema,
  operatorIdParamsSchema,
  updateOperatorSchema,
  updateOperatorStatusSchema,
} from './operator.validation';

const router = Router();

// Only an Admin can create or manage Operator accounts.
router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN));

router.get(
  '/',
  validateRequest({ query: zodValidator(listOperatorsQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await OperatorService.listOperators(req.validated?.query as ListOperatorsQuery);
    sendPaginated(res, 'Operators retrieved successfully', result);
  })
);

router.post(
  '/',
  validateRequest({ body: zodValidator(createOperatorSchema) }),
  catchAsync(async (req, res) => {
    const data = await OperatorService.createOperator(req.validated?.body as CreateOperatorInput);
    sendResponse(res, { statusCode: 201, message: 'Operator created successfully', data });
  })
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(operatorIdParamsSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorService.getOperator(id);
    sendResponse(res, { statusCode: 200, message: 'Operator retrieved successfully', data });
  })
);

router.patch(
  '/:id',
  validateRequest({ params: zodValidator(operatorIdParamsSchema), body: zodValidator(updateOperatorSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorService.updateOperator(id, req.validated?.body as UpdateOperatorInput);
    sendResponse(res, { statusCode: 200, message: 'Operator updated successfully', data });
  })
);

router.patch(
  '/:id/status',
  validateRequest({ params: zodValidator(operatorIdParamsSchema), body: zodValidator(updateOperatorStatusSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorService.updateStatus(id, req.validated?.body as UpdateOperatorStatusInput);
    sendResponse(res, { statusCode: 200, message: 'Operator status updated successfully', data });
  })
);

router.delete(
  '/:id',
  validateRequest({ params: zodValidator(operatorIdParamsSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorService.deleteOperator(id);
    sendResponse(res, {
      statusCode: 200,
      message: data.deleted ? 'Operator deleted successfully' : 'Operator has records and was deactivated',
      data,
    });
  })
);

export const OperatorRoutes = router;
