import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { buildTestApp, authHeader } from '../helpers/test-app.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';

describe('Dashboard routes', () => {
  let prisma: MockPrismaClient;
  let app: Express;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    app = buildTestApp(prisma);
  });

  describe('GET /api/v1/dashboard', () => {
    it('returns 401 without auth', async () => {
      const res = await request(app).get('/api/v1/dashboard');
      expect(res.status).toBe(401);
    });

    it('returns full overview payload', async () => {
      // headcount counts
      prisma.employee.count
        .mockResolvedValueOnce(50) // total
        .mockResolvedValueOnce(45) // active
        .mockResolvedValueOnce(2); // on leave
      prisma.employee.groupBy.mockResolvedValueOnce([
        { type: 'FULL_TIME', _count: { id: 40 } },
        { type: 'PART_TIME', _count: { id: 10 } },
      ]);

      // attendance today
      prisma.attendance.findMany.mockResolvedValueOnce([
        { status: 'PRESENT' },
        { status: 'LATE' },
      ]);
      prisma.leaveRequest.count
        .mockResolvedValueOnce(3) // approved leave today
        .mockResolvedValueOnce(7); // pending leave

      // upcoming shifts
      prisma.shift.findMany.mockResolvedValueOnce([
        { id: 'sh-1', name: 'Morning', date: new Date(), filledCount: 1, capacity: 2 },
      ]);

      // new hires
      prisma.employee.findMany
        .mockResolvedValueOnce([
          {
            id: 'e1',
            firstName: 'Alice',
            lastName: 'Smith',
            hireDate: new Date(),
            position: { title: 'Engineer' },
          },
        ])
        // anniversaries (all active)
        .mockResolvedValueOnce([]);

      // expiring certifications
      prisma.employeeSkill.findMany.mockResolvedValueOnce([]);

      // recent activity
      prisma.activityLog.findMany.mockResolvedValueOnce([
        {
          id: 'log-1',
          action: 'EMPLOYEE_CREATED',
          entityType: 'EMPLOYEE',
          entityId: 'e1',
          createdAt: new Date(),
        },
      ]);

      const res = await request(app).get('/api/v1/dashboard').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.headcount.total).toBe(50);
      expect(res.body.data.headcount.active).toBe(45);
      expect(res.body.data.headcount.byType).toEqual({ FULL_TIME: 40, PART_TIME: 10 });
      expect(res.body.data.attendanceToday.checkedIn).toBe(2);
      expect(res.body.data.attendanceToday.late).toBe(1);
      expect(res.body.data.pendingLeaveRequests).toBe(7);
      expect(res.body.data.upcomingShifts).toHaveLength(1);
      expect(res.body.data.newHires).toHaveLength(1);
      expect(res.body.data.recentActivity).toHaveLength(1);
    });

    it('returns 401 with an invalid token', async () => {
      const res = await request(app)
        .get('/api/v1/dashboard')
        .set('Authorization', 'Bearer not.a.valid.token');
      expect(res.status).toBe(401);
    });
  });
});
