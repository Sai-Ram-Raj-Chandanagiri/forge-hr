import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { DashboardService } from '../services/dashboard.service.js';

export function createDashboardRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const dashboardService = new DashboardService(prisma);

  // GET / — dashboard overview
  router.get(
    '/',
    authMiddleware,
    async (req, res, next) => {
      try {
        const overview = await dashboardService.getOverview();
        res.json({ success: true, data: overview });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
