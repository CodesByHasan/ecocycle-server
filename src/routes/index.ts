import { Router } from 'express';
import { AuthRoutes } from '../modules/auth/auth.route';
import { DashboardRoutes } from '../modules/dashboard/dashboard.route';
import { HealthRoutes } from '../modules/health/health.route';

interface ModuleRoute {
  path: string;
  route: Router;
}

const router = Router();

const moduleRoutes: ModuleRoute[] = [
  { path: '/health', route: HealthRoutes },
  { path: '/auth', route: AuthRoutes },
  { path: '/dashboard', route: DashboardRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;
