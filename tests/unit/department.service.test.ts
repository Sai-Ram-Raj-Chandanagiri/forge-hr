import { describe, it, expect, beforeEach } from 'vitest';
import { DepartmentService } from '../../src/services/department.service.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';
import { NotFoundError, ConflictError } from '../../src/errors/index.js';

describe('DepartmentService', () => {
  let prisma: MockPrismaClient;
  let service: DepartmentService;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service = new DepartmentService(prisma as any);
  });

  describe('create', () => {
    it('creates a department when code is unique', async () => {
      prisma.department.findUnique.mockResolvedValueOnce(null); // code lookup
      prisma.department.create.mockResolvedValueOnce({
        id: 'dept-1',
        name: 'Engineering',
        code: 'ENG',
      });

      const result = await service.create({ name: 'Engineering', code: 'ENG' });

      expect(prisma.department.create).toHaveBeenCalledOnce();
      expect(result.id).toBe('dept-1');
    });

    it('throws ConflictError when code already exists', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({ id: 'existing', code: 'ENG' });
      await expect(
        service.create({ name: 'Engineering', code: 'ENG' }),
      ).rejects.toBeInstanceOf(ConflictError);
      expect(prisma.department.create).not.toHaveBeenCalled();
    });

    it('throws NotFoundError when parentId references missing department', async () => {
      prisma.department.findUnique.mockResolvedValueOnce(null); // parent lookup
      await expect(
        service.create({ name: 'Sub', code: 'SUB', parentId: 'missing' }),
      ).rejects.toBeInstanceOf(NotFoundError);
      expect(prisma.department.create).not.toHaveBeenCalled();
    });

    it('validates parent before checking code uniqueness', async () => {
      prisma.department.findUnique
        .mockResolvedValueOnce({ id: 'parent-1' }) // parent lookup
        .mockResolvedValueOnce(null); // code lookup
      prisma.department.create.mockResolvedValueOnce({ id: 'dept-2' });

      await service.create({ name: 'Sub', code: 'SUB', parentId: 'parent-1' });
      expect(prisma.department.findUnique).toHaveBeenCalledTimes(2);
    });
  });

  describe('findAll', () => {
    it('returns paginated departments with meta', async () => {
      prisma.department.findMany.mockResolvedValueOnce([
        { id: 'd1', name: 'Eng' },
        { id: 'd2', name: 'HR' },
      ]);
      prisma.department.count.mockResolvedValueOnce(2);

      const result = await service.findAll({ page: 1, pageSize: 20 });
      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
      expect(result.meta.totalPages).toBe(1);
    });

    it('builds search filter when search is provided', async () => {
      prisma.department.findMany.mockResolvedValueOnce([]);
      prisma.department.count.mockResolvedValueOnce(0);

      await service.findAll({ search: 'Eng', page: 1, pageSize: 20 });
      const callArgs = prisma.department.findMany.mock.calls[0]?.[0];
      expect(callArgs.where.OR).toHaveLength(2);
    });
  });

  describe('findById', () => {
    it('returns department with computed head when present', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({
        id: 'd1',
        headId: 'emp-1',
      });
      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        firstName: 'Alice',
        lastName: 'Smith',
      });

      const result = await service.findById('d1');
      expect(result.head).toEqual(
        expect.objectContaining({ id: 'emp-1', firstName: 'Alice' }),
      );
    });

    it('returns null head when headId is unset', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({ id: 'd1', headId: null });
      const result = await service.findById('d1');
      expect(result.head).toBeNull();
      expect(prisma.employee.findUnique).not.toHaveBeenCalled();
    });

    it('throws NotFoundError when department does not exist', async () => {
      prisma.department.findUnique.mockResolvedValueOnce(null);
      await expect(service.findById('missing')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('deactivate', () => {
    it('deactivates a department with no active employees', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({ id: 'd1' });
      prisma.employee.count.mockResolvedValueOnce(0);
      prisma.department.update.mockResolvedValueOnce({ id: 'd1', isActive: false });

      const result = await service.deactivate('d1');
      expect(result.isActive).toBe(false);
    });

    it('refuses to deactivate when there are active employees', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({ id: 'd1' });
      prisma.employee.count.mockResolvedValueOnce(3);
      await expect(service.deactivate('d1')).rejects.toBeInstanceOf(ConflictError);
      expect(prisma.department.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundError when department does not exist', async () => {
      prisma.department.findUnique.mockResolvedValueOnce(null);
      await expect(service.deactivate('missing')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('getTree', () => {
    it('builds a hierarchical tree from a flat list', async () => {
      prisma.department.findMany.mockResolvedValueOnce([
        { id: 'root', name: 'Root', code: 'R', parentId: null, _count: { employees: 1 } },
        { id: 'child1', name: 'Child 1', code: 'C1', parentId: 'root', _count: { employees: 2 } },
        { id: 'child2', name: 'Child 2', code: 'C2', parentId: 'root', _count: { employees: 0 } },
        {
          id: 'grand',
          name: 'Grand',
          code: 'G',
          parentId: 'child1',
          _count: { employees: 5 },
        },
      ]);

      const tree = await service.getTree();
      expect(tree).toHaveLength(1);
      expect(tree[0]?.id).toBe('root');
      expect(tree[0]?.children).toHaveLength(2);
      const child1 = tree[0]?.children.find((c) => c.id === 'child1');
      expect(child1?.children).toHaveLength(1);
      expect(child1?.children[0]?.id).toBe('grand');
    });

    it('treats orphans (missing parent) as root nodes', async () => {
      prisma.department.findMany.mockResolvedValueOnce([
        { id: 'a', parentId: 'ghost', _count: { employees: 0 } },
        { id: 'b', parentId: null, _count: { employees: 0 } },
      ]);

      const tree = await service.getTree();
      expect(tree).toHaveLength(2);
    });
  });

  describe('update', () => {
    it('updates an existing department', async () => {
      prisma.department.findUnique.mockResolvedValueOnce({ id: 'd1', code: 'ENG' });
      prisma.department.update.mockResolvedValueOnce({
        id: 'd1',
        name: 'Engineering Updated',
      });

      const result = await service.update('d1', { name: 'Engineering Updated' });
      expect(result.name).toBe('Engineering Updated');
    });

    it('throws NotFoundError if id is missing', async () => {
      prisma.department.findUnique.mockResolvedValueOnce(null);
      await expect(service.update('missing', { name: 'X' })).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it('throws ConflictError when changing code to one that already exists', async () => {
      prisma.department.findUnique
        .mockResolvedValueOnce({ id: 'd1', code: 'ENG' })
        .mockResolvedValueOnce({ id: 'other', code: 'OPS' });
      await expect(service.update('d1', { code: 'OPS' })).rejects.toBeInstanceOf(
        ConflictError,
      );
    });
  });
});
