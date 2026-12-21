import { Router } from 'express';
import { AdminAreaRoutes } from '../modules/area/area.admin.route';
import { AreaRoutes } from '../modules/area/area.route';
import { AuthRoutes } from '../modules/auth/auth.route';
import { AdminCategoryRoutes } from '../modules/category/category.admin.route';
import { CategoryRoutes } from '../modules/category/category.route';
import { DashboardRoutes } from '../modules/dashboard/dashboard.route';
import { HealthRoutes } from '../modules/health/health.route';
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
  { path: '/admin/categories', route: AdminCategoryRoutes },
  { path: '/admin/areas', route: AdminAreaRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;
