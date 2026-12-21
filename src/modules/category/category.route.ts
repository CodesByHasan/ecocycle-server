import { Router } from 'express';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { CategoryService } from './category.service';
import {
  ListPublicCategoriesQuery,
  categoryIdParamSchema,
  listPublicCategoriesQuerySchema,
} from './category.validation';

const router = Router();

router.get(
  '/',
  validateRequest({ query: zodValidator(listPublicCategoriesQuerySchema) }),
  catchAsync(async (req, res) => {
    const data = await CategoryService.listPublic(req.validated?.query as ListPublicCategoriesQuery);
    sendResponse(res, { statusCode: 200, message: 'Categories retrieved successfully', data });
  })
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(categoryIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await CategoryService.getPublic(id);
    sendResponse(res, { statusCode: 200, message: 'Category retrieved successfully', data });
  })
);

export const CategoryRoutes = router;
