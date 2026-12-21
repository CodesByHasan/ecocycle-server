import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendPaginated } from '../../utils/pagination';
import { sendResponse } from '../../utils/sendResponse';
import { CategoryService } from './category.service';
import {
  AdminListCategoriesQuery,
  CreateCategoryInput,
  UpdateCategoryInput,
  adminListCategoriesQuerySchema,
  categoryIdParamSchema,
  createCategorySchema,
  updateCategorySchema,
} from './category.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN));

router.get(
  '/',
  validateRequest({ query: zodValidator(adminListCategoriesQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await CategoryService.listAdmin(req.validated?.query as AdminListCategoriesQuery);
    sendPaginated(res, 'Categories retrieved successfully', result);
  })
);

router.post(
  '/',
  validateRequest({ body: zodValidator(createCategorySchema) }),
  catchAsync(async (req, res) => {
    const data = await CategoryService.create(req.validated?.body as CreateCategoryInput);
    sendResponse(res, { statusCode: 201, message: 'Category created successfully', data });
  })
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(categoryIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await CategoryService.getAdmin(id);
    sendResponse(res, { statusCode: 200, message: 'Category retrieved successfully', data });
  })
);

router.patch(
  '/:id',
  validateRequest({ params: zodValidator(categoryIdParamSchema), body: zodValidator(updateCategorySchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await CategoryService.update(id, req.validated?.body as UpdateCategoryInput);
    sendResponse(res, { statusCode: 200, message: 'Category updated successfully', data });
  })
);

router.delete(
  '/:id',
  validateRequest({ params: zodValidator(categoryIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await CategoryService.remove(id);
    sendResponse(res, {
      statusCode: 200,
      message: data.deleted ? 'Category deleted successfully' : 'Category is in use and was deactivated',
      data,
    });
  })
);

export const AdminCategoryRoutes = router;
