import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { buildTestApp, authHeader } from '../helpers/test-app.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';

const VALID_UUID = '11111111-1111-1111-1111-111111111111';

describe('Employee routes', () => {
  let prisma: MockPrismaClient;
  let app: Express;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    app = buildTestApp(prisma);
  });

  describe('POST /api/v1/employees', () => {
    it('creates a new employee with valid input', async () => {
      prisma.employee.create.mockResolvedValueOnce({
        id: 'emp-1',
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice@example.com',
      });
      prisma.leaveType.findMany.mockResolvedValueOnce([]);
      prisma.activityLog.create.mockResolvedValueOnce({});

      const res = await request(app)
        .post('/api/v1/employees')
        .set(authHeader())
        .send({
          firstName: 'Alice',
          lastName: 'Smith',
          email: 'alice@example.com',
          employeeId: 'EMP001',
          type: 'FULL_TIME',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe('emp-1');
    });

    it('returns 400 when email is invalid', async () => {
      const res = await request(app)
        .post('/api/v1/employees')
        .set(authHeader())
        .send({
          firstName: 'Alice',
          lastName: 'Smith',
          email: 'not-an-email',
          employeeId: 'EMP001',
          type: 'FULL_TIME',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when type is missing', async () => {
      const res = await request(app)
        .post('/api/v1/employees')
        .set(authHeader())
        .send({
          firstName: 'Alice',
          lastName: 'Smith',
          email: 'alice@example.com',
          employeeId: 'EMP001',
        });

      expect(res.status).toBe(400);
    });

    it('returns 401 without auth header', async () => {
      const res = await request(app).post('/api/v1/employees').send({
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice@example.com',
        employeeId: 'EMP001',
        type: 'FULL_TIME',
      });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/employees', () => {
    it('returns paginated employees', async () => {
      prisma.employee.findMany.mockResolvedValueOnce([
        { id: 'e1', firstName: 'Alice', lastName: 'Smith' },
      ]);
      prisma.employee.count.mockResolvedValueOnce(1);

      const res = await request(app).get('/api/v1/employees').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.meta.total).toBe(1);
    });

    it('passes filter params to the service', async () => {
      prisma.employee.findMany.mockResolvedValueOnce([]);
      prisma.employee.count.mockResolvedValueOnce(0);

      await request(app)
        .get('/api/v1/employees')
        .query({ status: 'ACTIVE', type: 'FULL_TIME' })
        .set(authHeader());

      const args = prisma.employee.findMany.mock.calls[0]?.[0];
      expect(args.where.status).toBe('ACTIVE');
      expect(args.where.type).toBe('FULL_TIME');
    });
  });

  describe('GET /api/v1/employees/:id', () => {
    it('returns employee detail', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce({
        id: VALID_UUID,
        firstName: 'Alice',
        deletedAt: null,
      });
      prisma.leaveBalance.findMany.mockResolvedValueOnce([]);
      prisma.attendance.findMany.mockResolvedValueOnce([]);
      prisma.onboardingProgress.findMany.mockResolvedValueOnce([]);
      prisma.employeeSkill.count.mockResolvedValueOnce(0);

      const res = await request(app)
        .get(`/api/v1/employees/${VALID_UUID}`)
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(VALID_UUID);
    });

    it('returns 404 for missing employee', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce(null);
      const res = await request(app)
        .get(`/api/v1/employees/${VALID_UUID}`)
        .set(authHeader());
      expect(res.status).toBe(404);
    });

    it('returns 400 for invalid UUID', async () => {
      const res = await request(app)
        .get('/api/v1/employees/not-a-uuid')
        .set(authHeader());
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/employees/export', () => {
    it('returns CSV download', async () => {
      prisma.employee.findMany.mockResolvedValueOnce([
        {
          employeeId: 'EMP001',
          firstName: 'Alice',
          lastName: 'Smith',
          email: 'alice@example.com',
          phone: '555-1234',
          type: 'FULL_TIME',
          status: 'ACTIVE',
          department: { name: 'Engineering' },
          position: { title: 'Engineer' },
          hireDate: new Date('2023-01-15'),
          city: 'Austin',
          state: 'TX',
          country: 'USA',
          tags: [],
        },
      ]);

      const res = await request(app)
        .get('/api/v1/employees/export')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.text).toContain('Employee ID');
      expect(res.text).toContain('EMP001');
    });
  });
});
