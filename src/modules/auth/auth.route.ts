import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { AuthController } from './auth.controller';

const router = Router();
router.get('/me', authenticate, AuthController.getMe);

export const AuthRoutes = router;
