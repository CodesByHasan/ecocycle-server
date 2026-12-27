import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { AuthController } from './auth.controller';
import { updateMeSchema } from './auth.validation';

const router = Router();

router.get('/me', authenticate, AuthController.getMe);
router.patch('/me', authenticate, validateRequest({ body: zodValidator(updateMeSchema) }), AuthController.updateMe);

export const AuthRoutes = router;
