import { Router } from 'express';
import { AdminAreaRoutes } from '../modules/area/area.admin.route';
import { AreaRoutes } from '../modules/area/area.route';
import { AuthRoutes } from '../modules/auth/auth.route';
import { AdminCategoryRoutes } from '../modules/category/category.admin.route';
import { CategoryRoutes } from '../modules/category/category.route';
import { ChatRoutes } from '../modules/chat/chat.route';
import { DashboardRoutes } from '../modules/dashboard/dashboard.route';
import { HealthRoutes } from '../modules/health/health.route';
import { NotificationRoutes } from '../modules/notification/notification.route';
import { OperatorRoutes } from '../modules/operator/operator.route';
import { PaymentRoutes } from '../modules/payment/payment.route';
import { RecyclingRoutes } from '../modules/recycling/recycling.route';
import { OperatorRequestRoutes } from '../modules/request/request.operator.route';
import { RequestRoutes } from '../modules/request/request.route';
import { AdminRequestRoutes } from '../modules/request/request.admin.route';
import { UploadRoutes } from '../modules/upload/upload.route';

interface ModuleRoute {
  path: string;
  route: Router;
}

const router = Router();

const moduleRoutes: ModuleRoute[] = [
  { path: '/health', route: HealthRoutes },
  { path: '/auth', route: AuthRoutes },
  { path: '/dashboard', route: DashboardRoutes },
  { path: '/categories', route: CategoryRoutes },
  { path: '/areas', route: AreaRoutes },
  { path: '/uploads', route: UploadRoutes },
  { path: '/requests', route: RequestRoutes },
  { path: '/admin/categories', route: AdminCategoryRoutes },
  { path: '/admin/areas', route: AdminAreaRoutes },
  { path: '/admin/operators', route: OperatorRoutes },
  { path: '/admin/requests', route: AdminRequestRoutes },
  { path: '/operator/requests', route: OperatorRequestRoutes },
  { path: '/payments', route: PaymentRoutes },
  { path: '/operator/recycling', route: RecyclingRoutes },
  { path: '/notifications', route: NotificationRoutes },
  { path: '/chat', route: ChatRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;
