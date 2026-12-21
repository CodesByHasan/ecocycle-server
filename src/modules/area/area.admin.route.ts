import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendPaginated } from '../../utils/pagination';
import { sendResponse } from '../../utils/sendResponse';
import { AreaService } from './area.service';
import {
  AdminListAreasQuery,
  CreateAreaInput,
  UpdateAreaInput,
  adminListAreasQuerySchema,
  areaIdParamSchema,
  createAreaSchema,
  updateAreaSchema,
} from './area.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN));

router.get(
  '/',
  validateRequest({ query: zodValidator(adminListAreasQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await AreaService.listAdmin(req.validated?.query as AdminListAreasQuery);
    sendPaginated(res, 'Areas retrieved successfully', result);
  })
);

router.post(
  '/',
  validateRequest({ body: zodValidator(createAreaSchema) }),
  catchAsync(async (req, res) => {
    const data = await AreaService.create(req.validated?.body as CreateAreaInput);
    sendResponse(res, { statusCode: 201, message: 'Area created successfully', data });
  })
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(areaIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await AreaService.getAdmin(id);
    sendResponse(res, { statusCode: 200, message: 'Area retrieved successfully', data });
  })
);

router.patch(
  '/:id',
  validateRequest({ params: zodValidator(areaIdParamSchema), body: zodValidator(updateAreaSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await AreaService.update(id, req.validated?.body as UpdateAreaInput);
    sendResponse(res, { statusCode: 200, message: 'Area updated successfully', data });
  })
);

router.delete(
  '/:id',
  validateRequest({ params: zodValidator(areaIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await AreaService.remove(id);
    sendResponse(res, {
      statusCode: 200,
      message: data.deleted ? 'Area deleted successfully' : 'Area is in use and was deactivated',
      data,
    });
  })
);

export const AdminAreaRoutes = router;
