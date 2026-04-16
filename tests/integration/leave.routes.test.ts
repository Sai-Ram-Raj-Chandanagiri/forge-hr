import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { Prisma } from '@prisma/client';
import { buildTestApp, authHeader } from '../helpers/test-app.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';

const VALID_UUID = '11111111-1111-1111-1111-111111111111';
const VALID_UUID_2 = '22222222-2222-2222-2222-222222222222';
const VALID_UUID_3 = '33333333-3333-3333-3333-333333333333';

describe('Leave routes', () => {
  let prisma: MockPrismaClient;
  let app: Express;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    app = buildTestApp(prisma);
  });

  describe('POST /api/v1/leave-requests', () => {
    it('creates a leave request with valid data', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce({ id: VALID_UUID_2, isActive: true });
      prisma.leaveRequest.findFirst.mockResolvedValueOnce(null);
      prisma.leaveBalance.findUnique.mockResolvedValueOnce({
        id: 'bal-1',
        totalDays: new Prisma.Decimal(20),
        usedDays: new Prisma.Decimal(0),
        pendingDays: new Prisma.Decimal(0),
        carryForward: new Prisma.Decimal(0),
      });
      prisma.leaveBalance.update.mockResolvedValueOnce({});
      prisma.leaveRequest.create.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'PENDING',
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const res = await request(app)
        .post('/api/v1/leave-requests')
        .set(authHeader())
        .send({
          employeeId: VALID_UUID,
          leaveTypeId: VALID_UUID_2,
          startDate: '2025-06-02T00:00:00Z',
          endDate: '2025-06-04T00:00:00Z',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.id).toBe('lr-1');
    });

    it('returns 400 when endDate is before startDate', async () => {
      const res = await request(app)
        .post('/api/v1/leave-requests')
        .set(authHeader())
        .send({
          employeeId: VALID_UUID,
          leaveTypeId: VALID_UUID_2,
          startDate: '2025-06-04T00:00:00Z',
          endDate: '2025-06-02T00:00:00Z',
        });

      expect(res.status).toBe(400);
    });

    it('returns 400 for invalid employeeId', async () => {
      const res = await request(app)
        .post('/api/v1/leave-requests')
        .set(authHeader())
        .send({
          employeeId: 'not-a-uuid',
          leaveTypeId: VALID_UUID_2,
          startDate: '2025-06-02T00:00:00Z',
          endDate: '2025-06-04T00:00:00Z',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('PUT /api/v1/leave-requests/:id/approve', () => {
    it('approves a pending request', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: VALID_UUID_3,
        status: 'PENDING',
        employeeId: VALID_UUID,
        leaveTypeId: VALID_UUID_2,
        days: new Prisma.Decimal(2),
      });
      prisma.leaveBalance.update.mockResolvedValueOnce({});
      prisma.leaveRequest.update.mockResolvedValueOnce({
        id: VALID_UUID_3,
        status: 'APPROVED',
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const res = await request(app)
        .put(`/api/v1/leave-requests/${VALID_UUID_3}/approve`)
        .set(authHeader({ sub: 'reviewer-1' }))
        .send({ reviewNotes: 'Approved by manager' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('APPROVED');
    });

    it('returns 409 when approving non-pending request', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: VALID_UUID_3,
        status: 'APPROVED',
        employeeId: VALID_UUID,
        leaveTypeId: VALID_UUID_2,
        days: new Prisma.Decimal(2),
      });

      const res = await request(app)
        .put(`/api/v1/leave-requests/${VALID_UUID_3}/approve`)
        .set(authHeader({ sub: 'reviewer-1' }))
        .send({});

      expect(res.status).toBe(409);
    });

    it('returns 403 when approving own request', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: VALID_UUID_3,
        status: 'PENDING',
        employeeId: 'self-user',
        leaveTypeId: VALID_UUID_2,
        days: new Prisma.Decimal(2),
      });

      const res = await request(app)
        .put(`/api/v1/leave-requests/${VALID_UUID_3}/approve`)
        .set(authHeader({ sub: 'self-user' }))
        .send({});

      expect(res.status).toBe(403);
    });
  });

  describe('PUT /api/v1/leave-requests/:id/reject', () => {
    it('rejects a pending request', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: VALID_UUID_3,
        status: 'PENDING',
        employeeId: VALID_UUID,
        leaveTypeId: VALID_UUID_2,
        days: new Prisma.Decimal(2),
      });
      prisma.leaveBalance.update.mockResolvedValueOnce({});
      prisma.leaveRequest.update.mockResolvedValueOnce({
        id: VALID_UUID_3,
        status: 'REJECTED',
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const res = await request(app)
        .put(`/api/v1/leave-requests/${VALID_UUID_3}/reject`)
        .set(authHeader({ sub: 'reviewer-1' }))
        .send({ reviewNotes: 'Conflicts with project deadline' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REJECTED');
    });
  });

  describe('GET /api/v1/leave-requests/balances', () => {
    it('returns balances for an employee', async () => {
      prisma.leaveBalance.findMany.mockResolvedValueOnce([
        {
          id: 'b1',
          leaveTypeId: VALID_UUID_2,
          year: 2025,
          totalDays: new Prisma.Decimal(20),
          usedDays: new Prisma.Decimal(5),
          pendingDays: new Prisma.Decimal(2),
          carryForward: new Prisma.Decimal(0),
          leaveType: { id: VALID_UUID_2, name: 'PTO', code: 'PTO' },
        },
      ]);

      const res = await request(app)
        .get('/api/v1/leave-requests/balances')
        .query({ employeeId: VALID_UUID, year: 2025 })
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].remainingDays).toBe(13);
    });
  });

  describe('POST /api/v1/leave-requests/types', () => {
    it('creates a new leave type', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce(null);
      prisma.leaveType.create.mockResolvedValueOnce({
        id: 'lt-1',
        name: 'PTO',
        code: 'PTO',
      });

      const res = await request(app)
        .post('/api/v1/leave-requests/types')
        .set(authHeader())
        .send({
          name: 'PTO',
          code: 'PTO',
          defaultDays: 20,
          isPaid: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.code).toBe('PTO');
    });

    it('returns 400 with invalid color hex', async () => {
      const res = await request(app)
        .post('/api/v1/leave-requests/types')
        .set(authHeader())
        .send({
          name: 'PTO',
          code: 'PTO',
          defaultDays: 20,
          isPaid: true,
          color: 'red',
        });

      expect(res.status).toBe(400);
    });
  });
});
