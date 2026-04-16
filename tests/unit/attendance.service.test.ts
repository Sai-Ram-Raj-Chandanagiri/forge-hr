import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { Prisma } from '@prisma/client';
import { AttendanceService } from '../../src/services/attendance.service.js';
import { ActivityLogService } from '../../src/services/activity-log.service.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';
import { NotFoundError, ValidationError } from '../../src/errors/index.js';

describe('AttendanceService', () => {
  let prisma: MockPrismaClient;
  let activityLog: ActivityLogService;
  let service: AttendanceService;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    activityLog = new ActivityLogService(prisma as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service = new AttendanceService(prisma as any, activityLog);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('checkIn', () => {
    it('creates a new attendance record on first check-in of the day', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-06-02T09:00:00'));

      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        status: 'ACTIVE',
      });
      prisma.attendance.findUnique.mockResolvedValueOnce(null);
      prisma.shiftAssignment.findFirst.mockResolvedValueOnce(null);
      prisma.attendance.create.mockResolvedValueOnce({
        id: 'att-1',
        status: 'PRESENT',
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.checkIn('emp-1');
      expect(result.id).toBe('att-1');
      expect(prisma.attendance.create).toHaveBeenCalledOnce();
    });

    it('throws NotFoundError when employee does not exist', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce(null);
      await expect(service.checkIn('missing')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('throws ValidationError when employee is not ACTIVE', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        status: 'TERMINATED',
      });
      await expect(service.checkIn('emp-1')).rejects.toBeInstanceOf(ValidationError);
    });

    it('throws ValidationError if already checked in today', async () => {
      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        status: 'ACTIVE',
      });
      prisma.attendance.findUnique.mockResolvedValueOnce({ id: 'existing' });
      await expect(service.checkIn('emp-1')).rejects.toBeInstanceOf(ValidationError);
    });

    it('records LATE status when checking in after the threshold relative to a shift', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-06-02T09:30:00'));

      prisma.employee.findUnique.mockResolvedValueOnce({
        id: 'emp-1',
        status: 'ACTIVE',
      });
      prisma.attendance.findUnique.mockResolvedValueOnce(null);
      prisma.shiftAssignment.findFirst.mockResolvedValueOnce({
        id: 'sa-1',
        shift: { startTime: new Date('2025-06-02T09:00:00') },
      });
      prisma.attendance.create.mockResolvedValueOnce({
        id: 'att-1',
        status: 'LATE',
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.checkIn('emp-1');
      expect(result.status).toBe('LATE');

      const createCall = prisma.attendance.create.mock.calls[0]?.[0];
      expect(createCall.data.status).toBe('LATE');
    });
  });

  describe('checkOut', () => {
    it('updates the attendance with hours worked and overtime', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-06-02T18:00:00'));

      prisma.attendance.findFirst.mockResolvedValueOnce({
        id: 'att-1',
        checkIn: new Date('2025-06-02T09:00:00'),
        notes: null,
        status: 'PRESENT',
      });
      prisma.attendance.update.mockResolvedValueOnce({
        id: 'att-1',
        hoursWorked: new Prisma.Decimal(9),
        overtimeHours: new Prisma.Decimal(1),
      });
      prisma.activityLog.create.mockResolvedValueOnce({});

      const result = await service.checkOut('emp-1');
      expect(Number(result.hoursWorked)).toBe(9);
      expect(Number(result.overtimeHours)).toBe(1);
    });

    it('throws NotFoundError when no active check-in exists', async () => {
      prisma.attendance.findFirst.mockResolvedValueOnce(null);
      await expect(service.checkOut('emp-1')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('marks status HALF_DAY when worked under 4 hours', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-06-02T11:30:00'));

      prisma.attendance.findFirst.mockResolvedValueOnce({
        id: 'att-1',
        checkIn: new Date('2025-06-02T09:00:00'),
        notes: null,
        status: 'PRESENT',
      });
      prisma.attendance.update.mockResolvedValueOnce({ id: 'att-1', status: 'HALF_DAY' });
      prisma.activityLog.create.mockResolvedValueOnce({});

      await service.checkOut('emp-1');

      const updateArgs = prisma.attendance.update.mock.calls[0]?.[0];
      expect(updateArgs.data.status).toBe('HALF_DAY');
    });

    it('appends notes when previous notes exist', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-06-02T17:00:00'));

      prisma.attendance.findFirst.mockResolvedValueOnce({
        id: 'att-1',
        checkIn: new Date('2025-06-02T09:00:00'),
        notes: 'Started a bit late',
        status: 'PRESENT',
      });
      prisma.attendance.update.mockResolvedValueOnce({ id: 'att-1' });
      prisma.activityLog.create.mockResolvedValueOnce({});

      await service.checkOut('emp-1', 'Wrapped up project');
      const updateArgs = prisma.attendance.update.mock.calls[0]?.[0];
      expect(updateArgs.data.notes).toBe('Started a bit late\nWrapped up project');
    });
  });

  describe('update', () => {
    it('recalculates hours when checkIn and checkOut are present', async () => {
      prisma.attendance.findUnique.mockResolvedValueOnce({
        id: 'att-1',
        checkIn: new Date('2025-06-02T09:00:00'),
        checkOut: null,
        status: 'PRESENT',
        notes: null,
      });
      prisma.attendance.update.mockResolvedValueOnce({ id: 'att-1' });
      prisma.activityLog.create.mockResolvedValueOnce({});

      await service.update(
        'att-1',
        { checkOut: new Date('2025-06-02T18:30:00') },
        'manager-1',
      );

      const updateArgs = prisma.attendance.update.mock.calls[0]?.[0];
      expect(Number(updateArgs.data.hoursWorked)).toBe(9.5);
      expect(Number(updateArgs.data.overtimeHours)).toBe(1.5);
    });

    it('throws NotFoundError when record does not exist', async () => {
      prisma.attendance.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.update('missing', { status: 'PRESENT' }, 'm-1'),
      ).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('getSummary', () => {
    it('aggregates attendance metrics per employee', async () => {
      prisma.employee.findMany.mockResolvedValueOnce([
        {
          id: 'e1',
          firstName: 'Alice',
          lastName: 'Smith',
          department: { id: 'd1', name: 'Eng' },
        },
      ]);
      prisma.attendance.findMany.mockResolvedValueOnce([
        {
          employeeId: 'e1',
          status: 'PRESENT',
          hoursWorked: new Prisma.Decimal(8),
          overtimeHours: new Prisma.Decimal(0),
        },
        {
          employeeId: 'e1',
          status: 'LATE',
          hoursWorked: new Prisma.Decimal(7),
          overtimeHours: new Prisma.Decimal(0),
        },
        {
          employeeId: 'e1',
          status: 'HALF_DAY',
          hoursWorked: new Prisma.Decimal(3),
          overtimeHours: new Prisma.Decimal(0),
        },
      ]);

      const result = await service.getSummary('2025-06');
      expect(result).toHaveLength(1);
      const row = result[0]!;
      expect(row.presentDays).toBe(2);
      expect(row.lateDays).toBe(1);
      expect(row.halfDays).toBe(1);
      expect(row.totalHours).toBe(18);
      expect(row.employeeName).toBe('Alice Smith');
    });
  });

  describe('getToday', () => {
    it('returns summary counts and per-employee status', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-06-02T11:00:00'));

      prisma.employee.count.mockResolvedValueOnce(3);
      prisma.attendance.findMany.mockResolvedValueOnce([
        { employeeId: 'e1', status: 'PRESENT', checkIn: new Date(), checkOut: null },
        { employeeId: 'e2', status: 'LATE', checkIn: new Date(), checkOut: null },
      ]);
      prisma.leaveRequest.count.mockResolvedValueOnce(1);
      prisma.employee.findMany.mockResolvedValueOnce([
        { id: 'e1', firstName: 'A', lastName: 'A', email: 'a@x', department: null },
        { id: 'e2', firstName: 'B', lastName: 'B', email: 'b@x', department: null },
        { id: 'e3', firstName: 'C', lastName: 'C', email: 'c@x', department: null },
      ]);
      prisma.leaveRequest.findMany.mockResolvedValueOnce([{ employeeId: 'e3' }]);

      const result = await service.getToday();
      expect(result.summary.totalEmployees).toBe(3);
      expect(result.summary.checkedIn).toBe(2);
      expect(result.summary.late).toBe(1);
      expect(result.summary.onLeave).toBe(1);

      const e3 = result.employees.find((e) => e.id === 'e3');
      expect(e3?.todayStatus).toBe('ON_LEAVE');
      const e1 = result.employees.find((e) => e.id === 'e1');
      expect(e1?.todayStatus).toBe('PRESENT');
    });
  });
});
