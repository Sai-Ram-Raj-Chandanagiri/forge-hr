import { describe, it, expect, beforeEach } from 'vitest';
import { ShiftService } from '../../src/services/shift.service.js';
import { ActivityLogService } from '../../src/services/activity-log.service.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from '../../src/errors/index.js';

describe('ShiftService', () => {
  let prisma: MockPrismaClient;
  let activityLog: ActivityLogService;
  let service: ShiftService;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    activityLog = new ActivityLogService(prisma as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service = new ShiftService(prisma as any, activityLog);
  });

  describe('create', () => {
    it('creates a shift with default capacity 1', async () => {
      prisma.shift.create.mockResolvedValueOnce({ id: 'sh-1', capacity: 1 });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.create(
        {
          name: 'Morning',
          date: new Date('2025-06-02'),
          startTime: new Date('2025-06-02T09:00'),
          endTime: new Date('2025-06-02T17:00'),
        },
        'user-1',
      );
      expect(result.id).toBe('sh-1');
      const args = prisma.shift.create.mock.calls[0]?.[0];
      expect(args.data.capacity).toBe(1);
      expect(args.data.createdById).toBe('user-1');
    });

    it('uses provided capacity', async () => {
      prisma.shift.create.mockResolvedValueOnce({ id: 'sh-2', capacity: 5 });
      prisma.activityLog.create.mockResolvedValueOnce({});

      await service.create(
        {
          name: 'Big',
          date: new Date('2025-06-02'),
          startTime: new Date('2025-06-02T09:00'),
          endTime: new Date('2025-06-02T17:00'),
          capacity: 5,
        },
        'user-1',
      );
      const args = prisma.shift.create.mock.calls[0]?.[0];
      expect(args.data.capacity).toBe(5);
    });
  });

  describe('findById', () => {
    it('returns shift when it exists', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce({ id: 'sh-1', name: 'Morning' });
      const result = await service.findById('sh-1');
      expect(result.id).toBe('sh-1');
    });

    it('throws NotFoundError when shift is missing', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce(null);
      await expect(service.findById('missing')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('update', () => {
    it('rejects updates to completed shifts', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce({
        id: 'sh-1',
        status: 'COMPLETED',
      });
      await expect(service.update('sh-1', { name: 'X' })).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it('rejects updates to cancelled shifts', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce({
        id: 'sh-1',
        status: 'CANCELLED',
      });
      await expect(service.update('sh-1', { name: 'X' })).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it('updates a scheduled shift', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce({
        id: 'sh-1',
        status: 'SCHEDULED',
      });
      prisma.shift.update.mockResolvedValueOnce({ id: 'sh-1', name: 'New' });

      const result = await service.update('sh-1', { name: 'New' });
      expect(result.name).toBe('New');
    });
  });

  describe('cancel', () => {
    it('cancels shift and declines all assignments', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce({
        id: 'sh-1',
        assignments: [{ id: 'sa-1' }, { id: 'sa-2' }],
      });
      prisma.shiftAssignment.updateMany.mockResolvedValueOnce({ count: 2 });
      prisma.shift.update.mockResolvedValueOnce({ id: 'sh-1', status: 'CANCELLED' });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.cancel('sh-1', 'user-1');
      expect(result.status).toBe('CANCELLED');
      expect(prisma.shiftAssignment.updateMany).toHaveBeenCalledOnce();
    });

    it('throws NotFoundError if shift is missing', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce(null);
      await expect(service.cancel('missing', 'u-1')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('assign', () => {
    const baseShift = {
      id: 'sh-1',
      status: 'SCHEDULED',
      capacity: 2,
      filledCount: 0,
      date: new Date('2025-06-02'),
      startTime: new Date('2025-06-02T09:00'),
      endTime: new Date('2025-06-02T17:00'),
      assignments: [],
    };

    it('assigns an active employee to a shift with capacity', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce(baseShift);
      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        status: 'ACTIVE',
      });
      prisma.shiftAssignment.findFirst.mockResolvedValueOnce(null);
      prisma.shiftAssignment.create.mockResolvedValueOnce({
        id: 'sa-1',
        shiftId: 'sh-1',
      });
      prisma.shift.update.mockResolvedValueOnce({});
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.assign('sh-1', 'emp-1', 'user-1');
      expect(result.id).toBe('sa-1');
    });

    it('throws ConflictError when capacity is full', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce({
        ...baseShift,
        capacity: 1,
        filledCount: 1,
      });
      prisma.employee.findUnique.mockResolvedValueOnce({ id: 'emp-1', status: 'ACTIVE' });
      await expect(service.assign('sh-1', 'emp-1', 'u-1')).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it('throws ConflictError when employee is already assigned', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce({
        ...baseShift,
        assignments: [{ employeeId: 'emp-1' }],
      });
      prisma.employee.findUnique.mockResolvedValueOnce({ id: 'emp-1', status: 'ACTIVE' });
      await expect(service.assign('sh-1', 'emp-1', 'u-1')).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it('throws ValidationError when employee is not active', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce(baseShift);
      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        status: 'TERMINATED',
      });
      await expect(service.assign('sh-1', 'emp-1', 'u-1')).rejects.toBeInstanceOf(
        ValidationError,
      );
    });

    it('throws ConflictError on overlapping shift assignments', async () => {
      prisma.shift.findUnique.mockResolvedValueOnce(baseShift);
      prisma.employee.findUnique.mockResolvedValueOnce({ id: 'emp-1', status: 'ACTIVE' });
      prisma.shiftAssignment.findFirst.mockResolvedValueOnce({ id: 'overlap' });
      await expect(service.assign('sh-1', 'emp-1', 'u-1')).rejects.toBeInstanceOf(
        ConflictError,
      );
    });
  });

  describe('getCalendarEvents', () => {
    it('maps shifts to calendar events with status colors', async () => {
      prisma.shift.findMany.mockResolvedValueOnce([
        {
          id: 'sh-1',
          name: 'Morning',
          startTime: new Date('2025-06-02T09:00'),
          endTime: new Date('2025-06-02T17:00'),
          status: 'SCHEDULED',
          department: { id: 'd1', name: 'Eng' },
          capacity: 2,
          filledCount: 1,
          assignments: [
            {
              status: 'ASSIGNED',
              employee: { id: 'e1', firstName: 'A', lastName: 'B' },
            },
          ],
        },
      ]);

      const events = await service.getCalendarEvents(
        new Date('2025-06-01'),
        new Date('2025-06-30'),
      );
      expect(events).toHaveLength(1);
      expect(events[0]?.color).toBe('#3b82f6');
      expect(events[0]?.assignments).toHaveLength(1);
    });
  });
});
