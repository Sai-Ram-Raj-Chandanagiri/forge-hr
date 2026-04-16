import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { createEmployeeRoutes } from './employee.routes.js';
import { createDepartmentRoutes } from './department.routes.js';
import { createPositionRoutes } from './position.routes.js';
import { createShiftRoutes } from './shift.routes.js';
import { createAttendanceRoutes } from './attendance.routes.js';
import { createLeaveRoutes } from './leave.routes.js';
import { createOnboardingRoutes } from './onboarding.routes.js';
import { createSkillRoutes } from './skill.routes.js';
import { createDocumentRoutes } from './document.routes.js';
import { createReportRoutes } from './report.routes.js';
import { createDashboardRoutes } from './dashboard.routes.js';
import { createToolsRoutes } from './tools.routes.js';
import type { SkillRegistry } from '../lib/skill-registry.js';

export function createRoutes(
  prisma: PrismaClient,
  skillRegistry?: SkillRegistry,
): Router {
  const router = Router();

  // Domain routes
  router.use('/employees', createEmployeeRoutes(prisma));
  router.use('/departments', createDepartmentRoutes(prisma));
  router.use('/positions', createPositionRoutes(prisma));
  router.use('/shifts', createShiftRoutes(prisma));
  router.use('/attendance', createAttendanceRoutes(prisma));
  router.use('/leave-requests', createLeaveRoutes(prisma));
  router.use('/onboarding', createOnboardingRoutes(prisma));
  router.use('/skills', createSkillRoutes(prisma));
  router.use('/documents', createDocumentRoutes(prisma));
  router.use('/reports', createReportRoutes(prisma));
  router.use('/dashboard', createDashboardRoutes(prisma));

  // Agent dispatcher — single entry point for every registered skill
  router.use('/tools', createToolsRoutes(prisma, skillRegistry));

  return router;
}
