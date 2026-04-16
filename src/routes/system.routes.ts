import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';

export function createSystemRoutes(prisma: PrismaClient): Router {
  const router = Router();

  // GET /health — health check (public, no auth)
  router.get('/health', async (_req, res) => {
    let database = 'connected';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'disconnected';
    }

    res.json({
      status: 'ok',
      version: '1.0.0',
      uptime: process.uptime(),
      database,
    });
  });

  // GET /api/v1/info — A2A agent card (public, no auth)
  router.get('/api/v1/info', (_req, res) => {
    res.json({
      name: 'forge-hr',
      version: '1.0.0',
      description:
        'HR & Volunteer Management — employee profiles, attendance, leave management, shift scheduling, onboarding, and workforce reporting',
      url: 'http://localhost:4004',
      skills: [
        {
          id: 'hr.employee.create',
          name: 'Create Employee',
          description: 'Creates a new employee or volunteer profile',
          inputSchema: {},
          outputSchema: {},
        },
        {
          id: 'hr.attendance.checkin',
          name: 'Check In Employee',
          description: 'Records employee attendance check-in',
          inputSchema: {},
          outputSchema: {},
        },
        {
          id: 'hr.leave.submit',
          name: 'Submit Leave Request',
          description: 'Submits a new leave request for approval',
          inputSchema: {},
          outputSchema: {},
        },
        {
          id: 'hr.shift.create',
          name: 'Create Shift',
          description: 'Creates a new shift for scheduling',
          inputSchema: {},
          outputSchema: {},
        },
        {
          id: 'hr.report.headcount',
          name: 'Get Headcount Report',
          description:
            'Returns headcount breakdown by department, type, and status',
          inputSchema: {},
          outputSchema: {},
        },
        {
          id: 'hr.dashboard.overview',
          name: 'Get HR Dashboard',
          description: 'Returns aggregated HR overview data',
          inputSchema: {},
          outputSchema: {},
        },
      ],
      authentication: {
        type: 'bearer',
        required: true,
      },
    });
  });

  return router;
}
