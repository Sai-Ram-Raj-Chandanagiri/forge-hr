import { describe, it, expect, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import { ReportService } from '../../src/services/report.service.js';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/mock-prisma.js';

describe('ReportService', () => {
  let prisma: MockPrismaClient;
  let service: ReportService;

  beforeEach(() => {
    prisma = createMockPrismaClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service = new ReportService(prisma as any);
  });

  describe('getHeadcount', () => {
    it('returns aggregated headcount with department names resolved', async () => {
      prisma.employee.count.mockResolvedValueOnce(10);
      prisma.employee.groupBy
        .mockResolvedValueOnce([
          { departmentId: 'd1', _count: { id: 6 } },
          { departmentId: 'd2', _count: { id: 4 } },
        ])
        .mockResolvedValueOnce([
          { type: 'FULL_TIME', _count: { id: 8 } },
          { type: 'PART_TIME', _count: { id: 2 } },
        ])
        .mockResolvedValueOnce([{ status: 'ACTIVE', _count: { id: 10 } }]);

      prisma.department.findMany.mockResolvedValueOnce([
        { id: 'd1', name: 'Engineering' },
        { id: 'd2', name: 'Operations' },
      ]);

      const result = await service.getHeadcount();
      expect(result.total).toBe(10);
      expect(result.byDepartment).toHaveLength(2);
      expect(result.byDepartment.find((d) => d.departmentId === 'd1')?.departmentName).toBe(
        'Engineering',
      );
      expect(result.byType).toHaveLength(2);
      expect(result.byStatus).toHaveLength(1);
    });

    it('handles unassigned departments', async () => {
      prisma.employee.count.mockResolvedValueOnce(2);
      prisma.employee.groupBy
        .mockResolvedValueOnce([{ departmentId: null, _count: { id: 2 } }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const result = await service.getHeadcount();
      expect(result.byDepartment[0]?.departmentName).toBe('Unassigned');
    });
  });

  describe('getAttendanceRate', () => {
    it('computes overall and per-department rates', async () => {
      prisma.employee.count.mockResolvedValueOnce(2); // active employees
      prisma.attendance.findMany.mockResolvedValueOnce([
        { date: new Date('2025-06-02'), status: 'PRESENT', employee: { departmentId: 'd1' } },
        { date: new Date('2025-06-03'), status: 'LATE', employee: { departmentId: 'd1' } },
        { date: new Date('2025-06-04'), status: 'HALF_DAY', employee: { departmentId: 'd2' } },
      ]);
      prisma.department.findMany.mockResolvedValueOnce([
        { id: 'd1', name: 'Engineering' },
        { id: 'd2', name: 'Ops' },
      ]);

      const result = await service.getAttendanceRate(
        new Date('2025-06-02'),
        new Date('2025-06-06'),
      );

      expect(result.overallRate).toBeGreaterThan(0);
      expect(result.byDepartment).toHaveLength(2);
    });
  });

  describe('getLeaveSummary', () => {
    it('aggregates by type, department, and top users', async () => {
      prisma.leaveBalance.findMany.mockResolvedValueOnce([
        {
          employeeId: 'e1',
          leaveTypeId: 'lt-1',
          totalDays: new Prisma.Decimal(20),
          usedDays: new Prisma.Decimal(5),
          pendingDays: new Prisma.Decimal(0),
          leaveType: { id: 'lt-1', name: 'PTO' },
          employee: { id: 'e1', firstName: 'Alice', lastName: 'A', departmentId: 'd1' },
        },
        {
          employeeId: 'e2',
          leaveTypeId: 'lt-1',
          totalDays: new Prisma.Decimal(20),
          usedDays: new Prisma.Decimal(10),
          pendingDays: new Prisma.Decimal(2),
          leaveType: { id: 'lt-1', name: 'PTO' },
          employee: { id: 'e2', firstName: 'Bob', lastName: 'B', departmentId: 'd1' },
        },
      ]);
      prisma.department.findMany.mockResolvedValueOnce([{ id: 'd1', name: 'Engineering' }]);

      const result = await service.getLeaveSummary(2025);
      expect(result.byType).toHaveLength(1);
      expect(result.byType[0]?.totalAllocated).toBe(40);
      expect(result.byType[0]?.totalUsed).toBe(15);
      expect(result.byType[0]?.utilizationRate).toBe(37.5);
      expect(result.topUsers[0]?.name).toBe('Bob B');
      expect(result.topUsers[0]?.totalUsed).toBe(10);
    });
  });

  describe('getTurnover', () => {
    it('computes turnover rate from headcount and terminations', async () => {
      prisma.employee.count
        .mockResolvedValueOnce(10) // start
        .mockResolvedValueOnce(11) // end
        .mockResolvedValueOnce(3) // hires
        .mockResolvedValueOnce(2); // terminations
      prisma.employee.groupBy
        .mockResolvedValueOnce([{ departmentId: 'd1', _count: { id: 3 } }])
        .mockResolvedValueOnce([{ departmentId: 'd1', _count: { id: 2 } }]);
      prisma.department.findMany.mockResolvedValueOnce([{ id: 'd1', name: 'Eng' }]);
      prisma.employee.findMany
        .mockResolvedValueOnce([
          { hireDate: new Date('2025-01-15') },
          { hireDate: new Date('2025-02-10') },
        ])
        .mockResolvedValueOnce([{ terminationDate: new Date('2025-01-20') }]);

      const result = await service.getTurnover(
        new Date('2025-01-01'),
        new Date('2025-12-31'),
      );

      expect(result.totalAtStart).toBe(10);
      expect(result.totalAtEnd).toBe(11);
      expect(result.newHires).toBe(3);
      expect(result.terminations).toBe(2);
      expect(result.turnoverRate).toBeGreaterThan(0);
      expect(result.byDepartment).toHaveLength(1);
      expect(result.byMonth.length).toBeGreaterThan(0);
    });
  });

  describe('getSkillsMatrix', () => {
    it('aggregates skill counts by proficiency', async () => {
      prisma.employeeSkill.findMany
        .mockResolvedValueOnce([
          {
            skillId: 's1',
            proficiency: 'EXPERT',
            skill: { id: 's1', name: 'TypeScript', category: 'Programming' },
            employee: { id: 'e1', firstName: 'A', lastName: 'A' },
          },
          {
            skillId: 's1',
            proficiency: 'INTERMEDIATE',
            skill: { id: 's1', name: 'TypeScript', category: 'Programming' },
            employee: { id: 'e2', firstName: 'B', lastName: 'B' },
          },
        ])
        .mockResolvedValueOnce([]); // expiring

      const result = await service.getSkillsMatrix();
      expect(result.skills).toHaveLength(1);
      expect(result.skills[0]?.totalEmployees).toBe(2);
      expect(result.skills[0]?.byProficiency.EXPERT).toBe(1);
      expect(result.skills[0]?.byProficiency.INTERMEDIATE).toBe(1);
      expect(result.expiringCertifications).toEqual([]);
    });
  });
});
