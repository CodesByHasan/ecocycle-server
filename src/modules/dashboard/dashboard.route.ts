import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { DashboardController } from './dashboard.controller';

const router = Router();

router.use(authenticate);
router.get('/customer', authorizeRoles(USER_ROLES.CUSTOMER), DashboardController.customer);
router.get('/operator', authorizeRoles(USER_ROLES.OPERATOR), DashboardController.operator);
router.get('/admin', authorizeRoles(USER_ROLES.ADMIN), DashboardController.admin);

export const DashboardRoutes = router;
