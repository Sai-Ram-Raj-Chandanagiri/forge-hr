import { describe, it, expect, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import { LeaveService } from '../../src/services/leave.service.js';
import { ActivityLogService } from '../../src/services/activity-log.service.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
  ForbiddenError,
} from '../../src/errors/index.js';

describe('LeaveService', () => {
  let prisma: MockPrismaClient;
  let activityLog: ActivityLogService;
  let service: LeaveService;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    activityLog = new ActivityLogService(prisma as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service = new LeaveService(prisma as any, activityLog);
  });

  describe('createRequest', () => {
    const baseRequest = {
      employeeId: 'emp-1',
      leaveTypeId: 'lt-1',
      startDate: new Date('2025-06-02T00:00:00'), // Monday
      endDate: new Date('2025-06-04T00:00:00'), // Wednesday => 3 weekdays
      reason: 'Vacation',
    };

    it('creates a leave request when balance is sufficient', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce({
        id: 'lt-1',
        isActive: true,
      });
      prisma.leaveRequest.findFirst.mockResolvedValueOnce(null);
      prisma.leaveBalance.findUnique.mockResolvedValueOnce({
        id: 'bal-1',
        totalDays: new Prisma.Decimal(20),
        usedDays: new Prisma.Decimal(2),
        pendingDays: new Prisma.Decimal(0),
        carryForward: new Prisma.Decimal(0),
      });
      prisma.leaveBalance.update.mockResolvedValueOnce({});
      prisma.leaveRequest.create.mockResolvedValueOnce({
        id: 'lr-1',
        employeeId: 'emp-1',
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.createRequest(baseRequest, 'user-1');

      expect(result.id).toBe('lr-1');
      expect(prisma.leaveBalance.update).toHaveBeenCalledOnce();
      expect(prisma.leaveRequest.create).toHaveBeenCalledOnce();
    });

    it('throws ValidationError when end is before start', async () => {
      await expect(
        service.createRequest(
          {
            ...baseRequest,
            startDate: new Date('2025-06-04'),
            endDate: new Date('2025-06-02'),
          },
          'user-1',
        ),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it('throws NotFoundError when leave type does not exist', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce(null);
      await expect(service.createRequest(baseRequest, 'user-1')).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it('throws ValidationError when leave type is inactive', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce({ id: 'lt-1', isActive: false });
      await expect(service.createRequest(baseRequest, 'user-1')).rejects.toBeInstanceOf(
        ValidationError,
      );
    });

    it('throws ConflictError when an overlapping request exists', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce({ id: 'lt-1', isActive: true });
      prisma.leaveRequest.findFirst.mockResolvedValueOnce({ id: 'existing' });
      await expect(service.createRequest(baseRequest, 'user-1')).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it('throws ValidationError when balance is insufficient', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce({ id: 'lt-1', isActive: true });
      prisma.leaveRequest.findFirst.mockResolvedValueOnce(null);
      prisma.leaveBalance.findUnique.mockResolvedValueOnce({
        id: 'bal-1',
        totalDays: new Prisma.Decimal(2),
        usedDays: new Prisma.Decimal(1),
        pendingDays: new Prisma.Decimal(0),
        carryForward: new Prisma.Decimal(0),
      });

      await expect(service.createRequest(baseRequest, 'user-1')).rejects.toBeInstanceOf(
        ValidationError,
      );
    });
  });

  describe('approve', () => {
    it('approves a pending request and updates balance', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'PENDING',
        employeeId: 'emp-1',
        leaveTypeId: 'lt-1',
        days: new Prisma.Decimal(3),
      });
      prisma.leaveBalance.update.mockResolvedValueOnce({});
      prisma.leaveRequest.update.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'APPROVED',
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.approve('lr-1', 'reviewer-1', 'OK');
      expect(result.status).toBe('APPROVED');
      expect(prisma.leaveBalance.update).toHaveBeenCalledOnce();
    });

    it('throws NotFoundError if request does not exist', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce(null);
      await expect(service.approve('missing', 'r-1')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('throws ConflictError if request is not pending', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'APPROVED',
        employeeId: 'emp-1',
        leaveTypeId: 'lt-1',
        days: new Prisma.Decimal(1),
      });
      await expect(service.approve('lr-1', 'r-1')).rejects.toBeInstanceOf(ConflictError);
    });

    it('forbids approving your own request', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'PENDING',
        employeeId: 'self',
        leaveTypeId: 'lt-1',
        days: new Prisma.Decimal(1),
      });
      await expect(service.approve('lr-1', 'self')).rejects.toBeInstanceOf(ForbiddenError);
    });
  });

  describe('reject', () => {
    it('rejects a pending request and releases pending days', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'PENDING',
        employeeId: 'emp-1',
        leaveTypeId: 'lt-1',
        days: new Prisma.Decimal(2),
      });
      prisma.leaveBalance.update.mockResolvedValueOnce({});
      prisma.leaveRequest.update.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'REJECTED',
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.reject('lr-1', 'reviewer-1', 'No coverage');
      expect(result.status).toBe('REJECTED');
    });

    it('throws ConflictError when request is already rejected', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'REJECTED',
        employeeId: 'emp-1',
        leaveTypeId: 'lt-1',
        days: new Prisma.Decimal(2),
      });
      await expect(service.reject('lr-1', 'r-1')).rejects.toBeInstanceOf(ConflictError);
    });
  });

  describe('cancel', () => {
    it('cancels a pending request', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'PENDING',
        employeeId: 'emp-1',
        leaveTypeId: 'lt-1',
        days: new Prisma.Decimal(2),
        startDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 5),
      });
      prisma.leaveBalance.update.mockResolvedValueOnce({});
      prisma.leaveRequest.update.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'CANCELLED',
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.cancel('lr-1', 'emp-1');
      expect(result.status).toBe('CANCELLED');
    });

    it('refuses to cancel an approved leave that has already started', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'APPROVED',
        employeeId: 'emp-1',
        leaveTypeId: 'lt-1',
        days: new Prisma.Decimal(2),
        startDate: new Date(Date.now() - 1000 * 60 * 60 * 24),
      });
      await expect(service.cancel('lr-1', 'emp-1')).rejects.toBeInstanceOf(ConflictError);
    });

    it('throws ConflictError for non-cancellable statuses', async () => {
      prisma.leaveRequest.findUnique.mockResolvedValueOnce({
        id: 'lr-1',
        status: 'REJECTED',
        employeeId: 'emp-1',
        leaveTypeId: 'lt-1',
        days: new Prisma.Decimal(2),
        startDate: new Date(),
      });
      await expect(service.cancel('lr-1', 'emp-1')).rejects.toBeInstanceOf(ConflictError);
    });
  });

  describe('getBalances', () => {
    it('returns balances with computed remainingDays', async () => {
      prisma.leaveBalance.findMany.mockResolvedValueOnce([
        {
          id: 'b1',
          leaveTypeId: 'lt-1',
          year: 2025,
          totalDays: new Prisma.Decimal(20),
          usedDays: new Prisma.Decimal(5),
          pendingDays: new Prisma.Decimal(2),
          carryForward: new Prisma.Decimal(3),
          leaveType: { id: 'lt-1', name: 'PTO', code: 'PTO' },
        },
      ]);

      const result = await service.getBalances('emp-1', 2025);
      expect(result).toHaveLength(1);
      expect(result[0]?.remainingDays).toBe(16); // 20 + 3 - 5 - 2
    });
  });

  describe('createLeaveType', () => {
    it('creates a leave type when code is unique', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce(null);
      prisma.leaveType.create.mockResolvedValueOnce({ id: 'lt-1', code: 'PTO' });
      const result = await service.createLeaveType({
        name: 'Paid Time Off',
        code: 'PTO',
      });
      expect(result.id).toBe('lt-1');
    });

    it('throws ConflictError on duplicate code', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce({ id: 'existing', code: 'PTO' });
      await expect(
        service.createLeaveType({ name: 'Paid Time Off', code: 'PTO' }),
      ).rejects.toBeInstanceOf(ConflictError);
    });
  });

  describe('deleteLeaveType', () => {
    it('soft deletes when no active requests', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce({ id: 'lt-1' });
      prisma.leaveRequest.count.mockResolvedValueOnce(0);
      prisma.leaveType.update.mockResolvedValueOnce({ id: 'lt-1', isActive: false });

      const result = await service.deleteLeaveType('lt-1');
      expect(result.isActive).toBe(false);
    });

    it('refuses to delete with active requests', async () => {
      prisma.leaveType.findUnique.mockResolvedValueOnce({ id: 'lt-1' });
      prisma.leaveRequest.count.mockResolvedValueOnce(2);
      await expect(service.deleteLeaveType('lt-1')).rejects.toBeInstanceOf(ConflictError);
    });
  });
});
