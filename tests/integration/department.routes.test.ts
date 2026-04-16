import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { buildTestApp, authHeader } from '../helpers/test-app.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';

describe('Department routes', () => {
  let prisma: MockPrismaClient;
  let app: Express;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    app = buildTestApp(prisma);
  });

  describe('GET /api/v1/departments', () => {
    it('returns 401 without auth', async () => {
      const res = await request(app).get('/api/v1/departments');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns paginated list of departments', async () => {
      prisma.department.findMany.mockResolvedValueOnce([
        { id: 'd1', name: 'Engineering', code: 'ENG' },
        { id: 'd2', name: 'Operations', code: 'OPS' },
      ]);
      prisma.department.count.mockResolvedValueOnce(2);

      const res = await request(app)
        .get('/api/v1/departments')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.meta.total).toBe(2);
    });
  });

  describe('POST /api/v1/departments', () => {
    it('creates a department with valid input', async () => {
      prisma.department.findUnique.mockResolvedValueOnce(null);
      prisma.department.create.mockResolvedValueOnce({
        id: 'd1',
        name: 'Engineering',
        code: 'ENG',
      });

      const res = await request(app)
        .post('/api/v1/departments')
        .set(authHeader())
        .send({ name: 'Engineering', code: 'ENG' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe('d1');
    });

    it('returns 400 when required fields are missing', async () => {
      const res = await request(app)
        .post('/api/v1/departments')
        .set(authHeader())
        .send({ name: 'Engineering' }); // missing code

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 409 on duplicate code', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({ id: 'existing', code: 'ENG' });

      const res = await request(app)
        .post('/api/v1/departments')
        .set(authHeader())
        .send({ name: 'Engineering', code: 'ENG' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });
  });

  describe('GET /api/v1/departments/:id', () => {
    it('returns the department when found', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({
        id: '11111111-1111-1111-1111-111111111111',
        name: 'Engineering',
        headId: null,
      });

      const res = await request(app)
        .get('/api/v1/departments/11111111-1111-1111-1111-111111111111')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data.head).toBeNull();
    });

    it('returns 404 when not found', async () => {
      prisma.department.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/api/v1/departments/11111111-1111-1111-1111-111111111111')
        .set(authHeader());

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 for non-uuid id', async () => {
      const res = await request(app)
        .get('/api/v1/departments/not-a-uuid')
        .set(authHeader());

      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /api/v1/departments/:id', () => {
    it('returns 204 when deactivation succeeds', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({ id: 'd1' });
      prisma.employee.count.mockResolvedValueOnce(0);
      prisma.department.update.mockResolvedValueOnce({ id: 'd1', isActive: false });

      const res = await request(app)
        .delete('/api/v1/departments/11111111-1111-1111-1111-111111111111')
        .set(authHeader());

      expect(res.status).toBe(204);
    });

    it('returns 409 when active employees still exist', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({ id: 'd1' });
      prisma.employee.count.mockResolvedValueOnce(3);

      const res = await request(app)
        .delete('/api/v1/departments/11111111-1111-1111-1111-111111111111')
        .set(authHeader());

      expect(res.status).toBe(409);
    });
  });

  describe('GET /api/v1/departments/tree', () => {
    it('returns the hierarchical tree', async () => {
      prisma.department.findMany.mockResolvedValueOnce([
        { id: 'r', name: 'Root', code: 'R', parentId: null, _count: { employees: 0 } },
      ]);

      const res = await request(app).get('/api/v1/departments/tree').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].id).toBe('r');
    });
  });
});
