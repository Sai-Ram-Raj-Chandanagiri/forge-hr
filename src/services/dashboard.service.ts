import type { PrismaClient } from '@prisma/client';
import { startOfDay, endOfDay } from '../utils/date.js';

export class DashboardService {
  constructor(private readonly prisma: PrismaClient) {}

  async getOverview() {
    const now = new Date();
    const today = startOfDay(now);
    const todayEnd = endOfDay(now);

    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);

    const thirtyDaysFromNow = new Date(now);
    thirtyDaysFromNow.setDate(now.getDate() + 30);

    // --- Headcount ---
    const [totalEmployees, activeEmployees, onLeaveEmployees, byTypeRaw] =
      await Promise.all([
        this.prisma.employee.count({
          where: { deletedAt: null },
        }),
        this.prisma.employee.count({
          where: { deletedAt: null, status: 'ACTIVE' },
        }),
        this.prisma.employee.count({
          where: { deletedAt: null, status: 'ON_LEAVE' },
        }),
        this.prisma.employee.groupBy({
          by: ['type'],
          where: { deletedAt: null },
          _count: { id: true },
        }),
      ]);

    const byType: Record<string, number> = {};
    for (const entry of byTypeRaw) {
      byType[entry.type] = entry._count.id;
    }

    const headcount = {
      total: totalEmployees,
      active: activeEmployees,
      onLeave: onLeaveEmployees,
      byType,
    };

    // --- Attendance Today ---
    const [todayAttendance, approvedLeaveToday] = await Promise.all([
      this.prisma.attendance.findMany({
        where: {
          date: { gte: today, lte: todayEnd },
        },
      }),
      this.prisma.leaveRequest.count({
        where: {
          status: 'APPROVED',
          startDate: { lte: todayEnd },
          endDate: { gte: today },
        },
      }),
    ]);

    const checkedIn = todayAttendance.length;
    const lateCount = todayAttendance.filter((a) => a.status === 'LATE').length;
    const notCheckedIn = activeEmployees - checkedIn;
    const attendanceRate =
      activeEmployees > 0
        ? Math.round((checkedIn / activeEmployees) * 100 * 100) / 100
        : 0;

    const attendanceToday = {
      checkedIn,
      notCheckedIn: Math.max(0, notCheckedIn),
      late: lateCount,
      onLeave: approvedLeaveToday,
      rate: attendanceRate,
    };

    // --- Pending Leave Requests ---
    const pendingLeaveRequests = await this.prisma.leaveRequest.count({
      where: { status: 'PENDING' },
    });

    // --- Upcoming Shifts ---
    const upcomingShiftsRaw = await this.prisma.shift.findMany({
      where: {
        date: { gte: today },
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      },
      orderBy: { date: 'asc' },
      take: 5,
      select: {
        id: true,
        name: true,
        date: true,
        filledCount: true,
        capacity: true,
      },
    });

    const upcomingShifts = upcomingShiftsRaw.map((s) => ({
      id: s.id,
      name: s.name,
      date: s.date,
      filledCount: s.filledCount,
      capacity: s.capacity,
    }));

    // --- New Hires (last 30 days) ---
    const newHiresRaw = await this.prisma.employee.findMany({
      where: {
        deletedAt: null,
        hireDate: { gte: thirtyDaysAgo },
      },
      orderBy: { hireDate: 'desc' },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        hireDate: true,
        position: { select: { title: true } },
      },
    });

    const newHires = newHiresRaw.map((e) => ({
      id: e.id,
      name: `${e.firstName} ${e.lastName}`,
      position: e.position?.title ?? null,
      hireDate: e.hireDate,
    }));

    // --- Upcoming Anniversaries (next 30 days) ---
    // Get all active employees and filter in-memory by month+day
    const allActive = await this.prisma.employee.findMany({
      where: {
        deletedAt: null,
        status: { in: ['ACTIVE', 'ON_LEAVE'] },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        hireDate: true,
      },
    });

    const upcomingAnniversaries: Array<{
      id: string;
      name: string;
      years: number;
      date: Date;
    }> = [];

    for (const emp of allActive) {
      const hireDate = new Date(emp.hireDate);
      // Build this year's anniversary date
      const anniversaryThisYear = new Date(
        now.getFullYear(),
        hireDate.getMonth(),
        hireDate.getDate(),
      );

      // If anniversary already passed, check next year
      let anniversary = anniversaryThisYear;
      if (anniversary < today) {
        anniversary = new Date(
          now.getFullYear() + 1,
          hireDate.getMonth(),
          hireDate.getDate(),
        );
      }

      if (anniversary >= today && anniversary <= thirtyDaysFromNow) {
        const years = anniversary.getFullYear() - hireDate.getFullYear();
        if (years > 0) {
          upcomingAnniversaries.push({
            id: emp.id,
            name: `${emp.firstName} ${emp.lastName}`,
            years,
            date: anniversary,
          });
        }
      }
    }

    upcomingAnniversaries.sort((a, b) => a.date.getTime() - b.date.getTime());

    // --- Expiring Certifications (within 30 days) ---
    const expiringRaw = await this.prisma.employeeSkill.findMany({
      where: {
        expiryDate: {
          gte: now,
          lte: thirtyDaysFromNow,
        },
      },
      include: {
        employee: { select: { firstName: true, lastName: true } },
        skill: { select: { name: true } },
      },
      orderBy: { expiryDate: 'asc' },
    });

    const expiringCertifications = expiringRaw.map((r) => ({
      employeeName: `${r.employee.firstName} ${r.employee.lastName}`,
      skill: r.skill.name,
      expiryDate: r.expiryDate!,
    }));

    // --- Recent Activity ---
    const recentActivityRaw = await this.prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const recentActivity = recentActivityRaw.map((log) => ({
      id: log.id,
      action: log.action,
      description: `${log.action} on ${log.entityType} ${log.entityId}`,
      createdAt: log.createdAt,
    }));

    return {
      headcount,
      attendanceToday,
      pendingLeaveRequests,
      upcomingShifts,
      newHires,
      upcomingAnniversaries,
      expiringCertifications,
      recentActivity,
    };
  }
}
