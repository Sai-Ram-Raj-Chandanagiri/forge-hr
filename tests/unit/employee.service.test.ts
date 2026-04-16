import { describe, it, expect, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import { EmployeeService } from '../../src/services/employee.service.js';
import { ActivityLogService } from '../../src/services/activity-log.service.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';
import { NotFoundError } from '../../src/errors/index.js';

describe('EmployeeService', () => {
  let prisma: MockPrismaClient;
  let activityLog: ActivityLogService;
  let service: EmployeeService;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    activityLog = new ActivityLogService(prisma as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service = new EmployeeService(prisma as any, activityLog);
  });

  describe('create', () => {
    it('creates an employee and seeds leave balances for active leave types', async () => {
      prisma.employee.create.mockResolvedValueOnce({
        id: 'emp-1',
        firstName: 'Alice',
        lastName: 'Smith',
      });
      prisma.leaveType.findMany.mockResolvedValueOnce([
        { id: 'lt-1', defaultDays: 20 },
        { id: 'lt-2', defaultDays: 10 },
      ]);
      prisma.leaveBalance.createMany.mockResolvedValueOnce({ count: 2 });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.create(
        {
          firstName: 'Alice',
          lastName: 'Smith',
          email: 'alice@example.com',
          employeeId: 'EMP001',
        },
        'admin-1',
      );
      expect(result.id).toBe('emp-1');
      expect(prisma.leaveBalance.createMany).toHaveBeenCalledOnce();

      const balanceArgs = prisma.leaveBalance.createMany.mock.calls[0]?.[0];
      expect(balanceArgs.data).toHaveLength(2);
    });

    it('does not call createMany when no active leave types exist', async () => {
      prisma.employee.create.mockResolvedValueOnce({ id: 'emp-2' });
      prisma.leaveType.findMany.mockResolvedValueOnce([]);
      prisma.activityLog.create.mockResolvedValueOnce({});

      await service.create(
        {
          firstName: 'Bob',
          lastName: 'Jones',
          email: 'bob@example.com',
          employeeId: 'EMP002',
        },
        'admin-1',
      );
      expect(prisma.leaveBalance.createMany).not.toHaveBeenCalled();
    });

    it('logs an activity entry after creation', async () => {
      prisma.employee.create.mockResolvedValueOnce({ id: 'emp-3' });
      prisma.leaveType.findMany.mockResolvedValueOnce([]);
      prisma.activityLog.create.mockResolvedValueOnce({});

      await service.create(
        {
          firstName: 'Carol',
          lastName: 'Lee',
          email: 'carol@example.com',
          employeeId: 'EMP003',
        },
        'admin-1',
      );
      expect(prisma.activityLog.create).toHaveBeenCalledOnce();
      const args = prisma.activityLog.create.mock.calls[0]?.[0];
      expect(args.data.entityType).toBe('EMPLOYEE');
      expect(args.data.action).toBe('EMPLOYEE_CREATED');
    });
  });

  describe('findById', () => {
    it('returns employee with related data', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        deletedAt: null,
        firstName: 'Alice',
      });
      prisma.leaveBalance.findMany.mockResolvedValueOnce([]);
      prisma.attendance.findMany.mockResolvedValueOnce([]);
      prisma.onboardingProgress.findMany.mockResolvedValueOnce([]);
      prisma.employeeSkill.count.mockResolvedValueOnce(3);

      const result = await service.findById('emp-1');
      expect(result.id).toBe('emp-1');
      expect(result.skillCount).toBe(3);
      expect(result.leaveBalances).toEqual([]);
    });

    it('throws NotFoundError when employee is missing', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce(null);
      await expect(service.findById('missing')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('throws NotFoundError when employee is soft-deleted', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        deletedAt: new Date(),
      });
      await expect(service.findById('emp-1')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('findAll', () => {
    it('excludes terminated by default', async () => {
      prisma.employee.findMany.mockResolvedValueOnce([]);
      prisma.employee.count.mockResolvedValueOnce(0);

      await service.findAll({ page: 1, pageSize: 20 });
      const args = prisma.employee.findMany.mock.calls[0]?.[0];
      expect(args.where.deletedAt).toBeNull();
    });

    it('parses tag filters into hasSome', async () => {
      prisma.employee.findMany.mockResolvedValueOnce([]);
      prisma.employee.count.mockResolvedValueOnce(0);

      await service.findAll({ page: 1, pageSize: 20, tags: 'remote, manager' });
      const args = prisma.employee.findMany.mock.calls[0]?.[0];
      expect(args.where.tags).toEqual({ hasSome: ['remote', 'manager'] });
    });
  });

  describe('terminate', () => {
    it('marks employee as terminated and cancels future shifts and pending leave', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        deletedAt: null,
      });
      prisma.employee.update.mockResolvedValueOnce({ id: 'emp-1' });
      prisma.shiftAssignment.findMany.mockResolvedValueOnce([{ id: 'sa-1' }]);
      prisma.shiftAssignment.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.leaveRequest.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.activityLog.create.mockResolvedValueOnce({});

      await service.terminate('emp-1', { reason: 'Resigned' }, 'admin-1');
      expect(prisma.employee.update).toHaveBeenCalledOnce();
      expect(prisma.shiftAssignment.updateMany).toHaveBeenCalledOnce();
      expect(prisma.leaveRequest.updateMany).toHaveBeenCalledOnce();
    });

    it('throws NotFoundError if employee does not exist', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce(null);
      await expect(service.terminate('missing')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('exportCSV', () => {
    it('renders a CSV with the standard column set', async () => {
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
          position: { title: 'Senior Engineer' },
          hireDate: new Date('2023-01-15'),
          city: 'Austin',
          state: 'TX',
          country: 'USA',
          tags: ['remote', 'lead'],
        },
      ]);

      const csv = await service.exportCSV({});
      expect(csv).toContain('Employee ID,First Name');
      expect(csv).toContain('EMP001');
      expect(csv).toContain('Alice');
      expect(csv).toContain('Engineering');
      expect(csv).toContain('Senior Engineer');
      expect(csv).toContain('remote; lead');
    });
  });
});
