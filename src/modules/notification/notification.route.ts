import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { idParamSchema } from '../../utils/validators';
import { NotificationService } from './notification.service';

const router = Router();

// Every role reads only its own notifications: the owner comes from the verified token.
router.use(authenticate);

router.get(
  '/',
  catchAsync(async (req, res) => {
    const data = await NotificationService.listMine(req.user!.id);
    sendResponse(res, { statusCode: 200, message: 'Notifications retrieved successfully', data });
  })
);

router.patch(
  '/read-all',
  catchAsync(async (req, res) => {
    await NotificationService.markAllRead(req.user!.id);
    sendResponse(res, { statusCode: 200, message: 'All notifications marked as read', data: null });
  })
);

router.patch(
  '/:id/read',
  validateRequest({ params: zodValidator(idParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    await NotificationService.markRead(req.user!.id, id);
    sendResponse(res, { statusCode: 200, message: 'Notification marked as read', data: null });
  })
);

export const NotificationRoutes = router;
