import type { PrismaClient, Prisma } from '@prisma/client';
import { calculateWeekdays } from '../utils/date.js';

export class ReportService {
  constructor(private readonly prisma: PrismaClient) {}

  async getHeadcount(departmentId?: string, asOfDate?: Date) {
    const baseWhere: Prisma.EmployeeWhereInput = {
      deletedAt: null,
    };

    if (asOfDate) {
      baseWhere.hireDate = { lte: asOfDate };
    }

    if (departmentId) {
      baseWhere.departmentId = departmentId;
    }

    const [total, byDepartmentRaw, byTypeRaw, byStatusRaw] = await Promise.all([
      this.prisma.employee.count({ where: baseWhere }),

      this.prisma.employee.groupBy({
        by: ['departmentId'],
        where: baseWhere,
        _count: { id: true },
      }),

      this.prisma.employee.groupBy({
        by: ['type'],
        where: baseWhere,
        _count: { id: true },
      }),

      this.prisma.employee.groupBy({
        by: ['status'],
        where: baseWhere,
        _count: { id: true },
      }),
    ]);

    // Resolve department names
    const departmentIds = byDepartmentRaw
      .map((d) => d.departmentId)
      .filter((id): id is string => id !== null);

    const departments =
      departmentIds.length > 0
        ? await this.prisma.department.findMany({
            where: { id: { in: departmentIds } },
            select: { id: true, name: true },
          })
        : [];

    const deptMap = new Map(departments.map((d) => [d.id, d.name]));

    const byDepartment = byDepartmentRaw.map((d) => ({
      departmentId: d.departmentId,
      departmentName: d.departmentId ? deptMap.get(d.departmentId) ?? 'Unknown' : 'Unassigned',
      count: d._count.id,
    }));

    const byType = byTypeRaw.map((t) => ({
      type: t.type,
      count: t._count.id,
    }));

    const byStatus = byStatusRaw.map((s) => ({
      status: s.status,
      count: s._count.id,
    }));

    return { total, byDepartment, byType, byStatus };
  }

  async getAttendanceRate(
    startDate: Date,
    endDate: Date,
    departmentId?: string,
    groupBy?: 'day' | 'week' | 'month',
  ) {
    const employeeWhere: Prisma.EmployeeWhereInput = {
      deletedAt: null,
      status: 'ACTIVE',
    };

    if (departmentId) {
      employeeWhere.departmentId = departmentId;
    }

    const activeEmployeeCount = await this.prisma.employee.count({
      where: employeeWhere,
    });

    const attendanceWhere: Prisma.AttendanceWhereInput = {
      date: { gte: startDate, lte: endDate },
    };

    if (departmentId) {
      attendanceWhere.employee = { departmentId };
    }

    const records = await this.prisma.attendance.findMany({
      where: attendanceWhere,
      include: {
        employee: {
          select: { id: true, departmentId: true },
        },
      },
      orderBy: { date: 'asc' },
    });

    const totalWorkdays = calculateWeekdays(startDate, endDate);

    // Overall rate
    let presentDays = 0;
    let lateDays = 0;
    let halfDays = 0;

    for (const r of records) {
      if (r.status === 'PRESENT') presentDays++;
      else if (r.status === 'LATE') lateDays++;
      else if (r.status === 'HALF_DAY') halfDays++;
    }

    const totalExpected = activeEmployeeCount * totalWorkdays;
    const overallRate =
      totalExpected > 0
        ? Math.round(((presentDays + lateDays + halfDays * 0.5) / totalExpected) * 100 * 100) / 100
        : 0;

    // Group by period
    const periods: Array<{
      period: string;
      rate: number;
      totalDays: number;
      presentDays: number;
    }> = [];

    if (groupBy) {
      const periodMap = new Map<
        string,
        { present: number; late: number; half: number; total: number }
      >();

      for (const r of records) {
        const date = new Date(r.date);
        let key: string;

        if (groupBy === 'day') {
          key = date.toISOString().split('T')[0]!;
        } else if (groupBy === 'week') {
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          key = weekStart.toISOString().split('T')[0]!;
        } else {
          key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        }

        const entry = periodMap.get(key) || { present: 0, late: 0, half: 0, total: 0 };
        entry.total++;
        if (r.status === 'PRESENT') entry.present++;
        else if (r.status === 'LATE') entry.late++;
        else if (r.status === 'HALF_DAY') entry.half++;
        periodMap.set(key, entry);
      }

      for (const [period, stats] of periodMap) {
        const periodPresent = stats.present + stats.late + stats.half * 0.5;
        periods.push({
          period,
          rate: stats.total > 0 ? Math.round((periodPresent / stats.total) * 100 * 100) / 100 : 0,
          totalDays: stats.total,
          presentDays: stats.present + stats.late,
        });
      }
    }

    // Group by department
    const deptMap = new Map<
      string,
      { present: number; late: number; half: number; total: number }
    >();

    for (const r of records) {
      const deptId = r.employee.departmentId ?? 'unassigned';
      const entry = deptMap.get(deptId) || { present: 0, late: 0, half: 0, total: 0 };
      entry.total++;
      if (r.status === 'PRESENT') entry.present++;
      else if (r.status === 'LATE') entry.late++;
      else if (r.status === 'HALF_DAY') entry.half++;
      deptMap.set(deptId, entry);
    }

    const departmentIds = [...deptMap.keys()].filter((k) => k !== 'unassigned');
    const departments =
      departmentIds.length > 0
        ? await this.prisma.department.findMany({
            where: { id: { in: departmentIds } },
            select: { id: true, name: true },
          })
        : [];
    const deptNameMap = new Map(departments.map((d) => [d.id, d.name]));

    const byDepartment: Array<{ department: string; rate: number }> = [];
    for (const [deptId, stats] of deptMap) {
      const effective = stats.present + stats.late + stats.half * 0.5;
      byDepartment.push({
        department: deptId === 'unassigned' ? 'Unassigned' : deptNameMap.get(deptId) ?? 'Unknown',
        rate: stats.total > 0 ? Math.round((effective / stats.total) * 100 * 100) / 100 : 0,
      });
    }

    return { overallRate, periods, byDepartment };
  }

  async getLeaveSummary(year?: number, departmentId?: string, leaveTypeId?: string) {
    const targetYear = year ?? new Date().getFullYear();

    const balanceWhere: Prisma.LeaveBalanceWhereInput = {
      year: targetYear,
    };

    if (departmentId) {
      balanceWhere.employee = { departmentId };
    }

    if (leaveTypeId) {
      balanceWhere.leaveTypeId = leaveTypeId;
    }

    const balances = await this.prisma.leaveBalance.findMany({
      where: balanceWhere,
      include: {
        leaveType: { select: { id: true, name: true } },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            departmentId: true,
          },
        },
      },
    });

    // By type
    const typeMap = new Map<
      string,
      {
        leaveTypeName: string;
        totalAllocated: number;
        totalUsed: number;
        totalPending: number;
      }
    >();

    for (const b of balances) {
      const key = b.leaveTypeId;
      const entry = typeMap.get(key) || {
        leaveTypeName: b.leaveType.name,
        totalAllocated: 0,
        totalUsed: 0,
        totalPending: 0,
      };
      entry.totalAllocated += Number(b.totalDays);
      entry.totalUsed += Number(b.usedDays);
      entry.totalPending += Number(b.pendingDays);
      typeMap.set(key, entry);
    }

    const byType = [...typeMap.entries()].map(([, entry]) => ({
      ...entry,
      utilizationRate:
        entry.totalAllocated > 0
          ? Math.round((entry.totalUsed / entry.totalAllocated) * 100 * 100) / 100
          : 0,
    }));

    // By department
    const deptAggMap = new Map<
      string,
      { totalUsed: number; employeeIds: Set<string> }
    >();

    for (const b of balances) {
      const deptId = b.employee.departmentId ?? 'unassigned';
      const entry = deptAggMap.get(deptId) || {
        totalUsed: 0,
        employeeIds: new Set<string>(),
      };
      entry.totalUsed += Number(b.usedDays);
      entry.employeeIds.add(b.employeeId);
      deptAggMap.set(deptId, entry);
    }

    const allDeptIds = [...deptAggMap.keys()].filter((k) => k !== 'unassigned');
    const departments =
      allDeptIds.length > 0
        ? await this.prisma.department.findMany({
            where: { id: { in: allDeptIds } },
            select: { id: true, name: true },
          })
        : [];
    const deptNameMap = new Map(departments.map((d) => [d.id, d.name]));

    const byDepartment = [...deptAggMap.entries()].map(([deptId, entry]) => ({
      department:
        deptId === 'unassigned' ? 'Unassigned' : deptNameMap.get(deptId) ?? 'Unknown',
      totalUsed: Math.round(entry.totalUsed * 100) / 100,
      avgPerEmployee:
        entry.employeeIds.size > 0
          ? Math.round((entry.totalUsed / entry.employeeIds.size) * 100) / 100
          : 0,
    }));

    // Top users
    const employeeUsage = new Map<
      string,
      { name: string; totalUsed: number }
    >();

    for (const b of balances) {
      const key = b.employeeId;
      const entry = employeeUsage.get(key) || {
        name: `${b.employee.firstName} ${b.employee.lastName}`,
        totalUsed: 0,
      };
      entry.totalUsed += Number(b.usedDays);
      employeeUsage.set(key, entry);
    }

    const topUsers = [...employeeUsage.entries()]
      .map(([employeeId, entry]) => ({
        employeeId,
        name: entry.name,
        totalUsed: Math.round(entry.totalUsed * 100) / 100,
      }))
      .sort((a, b) => b.totalUsed - a.totalUsed)
      .slice(0, 10);

    return { byType, byDepartment, topUsers };
  }

  async getTurnover(startDate: Date, endDate: Date, departmentId?: string) {
    const baseDeptFilter: Prisma.EmployeeWhereInput = departmentId
      ? { departmentId }
      : {};

    const [totalAtStart, totalAtEnd, newHiresCount, terminationsCount] =
      await Promise.all([
        // Employees at start: hired before or on startDate, not terminated before startDate
        this.prisma.employee.count({
          where: {
            ...baseDeptFilter,
            hireDate: { lte: startDate },
            OR: [
              { terminationDate: null },
              { terminationDate: { gt: startDate } },
            ],
          },
        }),

        // Employees at end
        this.prisma.employee.count({
          where: {
            ...baseDeptFilter,
            hireDate: { lte: endDate },
            OR: [
              { terminationDate: null },
              { terminationDate: { gt: endDate } },
            ],
          },
        }),

        // New hires in period
        this.prisma.employee.count({
          where: {
            ...baseDeptFilter,
            hireDate: { gte: startDate, lte: endDate },
          },
        }),

        // Terminations in period
        this.prisma.employee.count({
          where: {
            ...baseDeptFilter,
            terminationDate: { gte: startDate, lte: endDate },
          },
        }),
      ]);

    const avgHeadcount = (totalAtStart + totalAtEnd) / 2;
    const turnoverRate =
      avgHeadcount > 0
        ? Math.round((terminationsCount / avgHeadcount) * 100 * 100) / 100
        : 0;

    // By department breakdown
    const deptHires = await this.prisma.employee.groupBy({
      by: ['departmentId'],
      where: {
        ...baseDeptFilter,
        hireDate: { gte: startDate, lte: endDate },
      },
      _count: { id: true },
    });

    const deptTerminations = await this.prisma.employee.groupBy({
      by: ['departmentId'],
      where: {
        ...baseDeptFilter,
        terminationDate: { gte: startDate, lte: endDate },
      },
      _count: { id: true },
    });

    const allDeptIds = new Set<string>();
    for (const d of deptHires) {
      if (d.departmentId) allDeptIds.add(d.departmentId);
    }
    for (const d of deptTerminations) {
      if (d.departmentId) allDeptIds.add(d.departmentId);
    }

    const departments =
      allDeptIds.size > 0
        ? await this.prisma.department.findMany({
            where: { id: { in: [...allDeptIds] } },
            select: { id: true, name: true },
          })
        : [];
    const deptNameMap = new Map(departments.map((d) => [d.id, d.name]));

    const deptHiresMap = new Map(
      deptHires.map((d) => [d.departmentId ?? 'unassigned', d._count.id]),
    );
    const deptTermsMap = new Map(
      deptTerminations.map((d) => [d.departmentId ?? 'unassigned', d._count.id]),
    );

    const byDepartment = [...new Set([...deptHiresMap.keys(), ...deptTermsMap.keys()])].map(
      (deptId) => ({
        department:
          deptId === 'unassigned' ? 'Unassigned' : deptNameMap.get(deptId) ?? 'Unknown',
        hires: deptHiresMap.get(deptId) ?? 0,
        terminations: deptTermsMap.get(deptId) ?? 0,
      }),
    );

    // By month breakdown
    const hiredEmployees = await this.prisma.employee.findMany({
      where: {
        ...baseDeptFilter,
        hireDate: { gte: startDate, lte: endDate },
      },
      select: { hireDate: true },
    });

    const terminatedEmployees = await this.prisma.employee.findMany({
      where: {
        ...baseDeptFilter,
        terminationDate: { gte: startDate, lte: endDate },
      },
      select: { terminationDate: true },
    });

    const monthMap = new Map<string, { hires: number; terminations: number }>();

    for (const e of hiredEmployees) {
      const key = `${e.hireDate.getFullYear()}-${String(e.hireDate.getMonth() + 1).padStart(2, '0')}`;
      const entry = monthMap.get(key) || { hires: 0, terminations: 0 };
      entry.hires++;
      monthMap.set(key, entry);
    }

    for (const e of terminatedEmployees) {
      if (e.terminationDate) {
        const key = `${e.terminationDate.getFullYear()}-${String(e.terminationDate.getMonth() + 1).padStart(2, '0')}`;
        const entry = monthMap.get(key) || { hires: 0, terminations: 0 };
        entry.terminations++;
        monthMap.set(key, entry);
      }
    }

    const byMonth = [...monthMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, stats]) => ({
        month,
        hires: stats.hires,
        terminations: stats.terminations,
      }));

    return {
      totalAtStart,
      totalAtEnd,
      newHires: newHiresCount,
      terminations: terminationsCount,
      turnoverRate,
      byDepartment,
      byMonth,
    };
  }

  async getSkillsMatrix(departmentId?: string, category?: string) {
    const employeeSkillWhere: Prisma.EmployeeSkillWhereInput = {};

    if (departmentId) {
      employeeSkillWhere.employee = { departmentId };
    }

    if (category) {
      employeeSkillWhere.skill = { category };
    }

    const employeeSkills = await this.prisma.employeeSkill.findMany({
      where: employeeSkillWhere,
      include: {
        skill: { select: { id: true, name: true, category: true } },
        employee: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    // Build skills matrix
    const skillMap = new Map<
      string,
      {
        skillName: string;
        category: string | null;
        totalEmployees: number;
        byProficiency: { BEGINNER: number; INTERMEDIATE: number; ADVANCED: number; EXPERT: number };
      }
    >();

    for (const es of employeeSkills) {
      const key = es.skillId;
      const entry = skillMap.get(key) || {
        skillName: es.skill.name,
        category: es.skill.category,
        totalEmployees: 0,
        byProficiency: { BEGINNER: 0, INTERMEDIATE: 0, ADVANCED: 0, EXPERT: 0 },
      };
      entry.totalEmployees++;
      entry.byProficiency[es.proficiency]++;
      skillMap.set(key, entry);
    }

    const skills = [...skillMap.values()];

    // Expiring certifications (within 30 days)
    const now = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(now.getDate() + 30);

    const expiringWhere: Prisma.EmployeeSkillWhereInput = {
      expiryDate: {
        gte: now,
        lte: thirtyDaysFromNow,
      },
    };

    if (departmentId) {
      expiringWhere.employee = { departmentId };
    }

    if (category) {
      expiringWhere.skill = { category };
    }

    const expiringRecords = await this.prisma.employeeSkill.findMany({
      where: expiringWhere,
      include: {
        employee: { select: { firstName: true, lastName: true } },
        skill: { select: { name: true } },
      },
      orderBy: { expiryDate: 'asc' },
    });

    const expiringCertifications = expiringRecords.map((r) => {
      const expiryDate = r.expiryDate!;
      const diffMs = expiryDate.getTime() - now.getTime();
      const daysUntilExpiry = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      return {
        employeeName: `${r.employee.firstName} ${r.employee.lastName}`,
        skillName: r.skill.name,
        expiryDate,
        daysUntilExpiry,
      };
    });

    return { skills, expiringCertifications };
  }
}
