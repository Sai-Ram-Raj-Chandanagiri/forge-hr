import { type PrismaClient, Prisma } from '@prisma/client';
import type { ActivityLogService } from './activity-log.service.js';
import { calculateMeta, buildPrismaArgs } from '../utils/pagination.js';
import {
  startOfDay,
  endOfDay,
  calculateHoursWorked,
  determineAttendanceStatus,
  calculateWeekdays,
} from '../utils/date.js';
import { DEFAULT_WORK_START_TIME } from '../config/constants.js';
import { NotFoundError, ValidationError } from '../errors/index.js';

export class AttendanceService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly activityLog: ActivityLogService,
  ) {}

  async checkIn(employeeId: string, notes?: string, performedById?: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    if (employee.status !== 'ACTIVE') {
      throw new ValidationError('Employee is not active');
    }

    const now = new Date();
    const today = startOfDay(now);

    // Check for existing check-in today
    const existing = await this.prisma.attendance.findUnique({
      where: {
        employeeId_date: {
          employeeId,
          date: today,
        },
      },
    });

    if (existing) {
      throw new ValidationError('Employee already checked in for today');
    }

    // Find expected start time from today's shift, or use default
    let expectedStart: string | undefined;
    const todayShift = await this.prisma.shiftAssignment.findFirst({
      where: {
        employeeId,
        status: { notIn: ['DECLINED'] },
        shift: {
          date: today,
          status: { not: 'CANCELLED' },
        },
      },
      include: { shift: true },
    });

    if (todayShift) {
      const shiftStart = todayShift.shift.startTime;
      const hours = shiftStart.getHours().toString().padStart(2, '0');
      const minutes = shiftStart.getMinutes().toString().padStart(2, '0');
      expectedStart = `${hours}:${minutes}`;
    }

    const status = determineAttendanceStatus(now, expectedStart || DEFAULT_WORK_START_TIME);

    const attendance = await this.prisma.attendance.create({
      data: {
        employeeId,
        date: today,
        checkIn: now,
        status,
        notes,
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    await this.activityLog.log({
      entityType: 'Attendance',
      entityId: attendance.id,
      action: 'ATTENDANCE_CHECK_IN',
      changes: { checkIn: now.toISOString(), status } as unknown as Prisma.InputJsonValue,
      performedById: performedById || employeeId,
    });

    return attendance;
  }

  async checkOut(employeeId: string, notes?: string, performedById?: string) {
    const now = new Date();
    const today = startOfDay(now);

    const attendance = await this.prisma.attendance.findFirst({
      where: {
        employeeId,
        date: today,
        checkIn: { not: undefined },
        checkOut: null,
      },
    });

    if (!attendance) {
      throw new NotFoundError(
        'No active check-in found for today. Please check in first.',
      );
    }

    const { hoursWorked, overtimeHours } = calculateHoursWorked(
      attendance.checkIn,
      now,
    );

    let status = attendance.status;
    if (hoursWorked < 4) {
      status = 'HALF_DAY';
    }

    const updated = await this.prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        checkOut: now,
        hoursWorked: new Prisma.Decimal(hoursWorked),
        overtimeHours: new Prisma.Decimal(overtimeHours),
        status,
        notes: notes ? (attendance.notes ? `${attendance.notes}\n${notes}` : notes) : undefined,
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    await this.activityLog.log({
      entityType: 'Attendance',
      entityId: attendance.id,
      action: 'ATTENDANCE_CHECK_OUT',
      changes: {
        checkOut: now.toISOString(),
        hoursWorked,
        overtimeHours,
        status,
      } as unknown as Prisma.InputJsonValue,
      performedById: performedById || employeeId,
    });

    return updated;
  }

  async findAll(filters: {
    employeeId?: string;
    departmentId?: string;
    date?: Date;
    startDate?: Date;
    endDate?: Date;
    status?: string;
    page: number;
    pageSize: number;
  }) {
    const where: Prisma.AttendanceWhereInput = {};

    if (filters.employeeId) {
      where.employeeId = filters.employeeId;
    }

    if (filters.departmentId) {
      where.employee = { departmentId: filters.departmentId };
    }

    if (filters.date) {
      where.date = startOfDay(filters.date);
    } else if (filters.startDate || filters.endDate) {
      where.date = {};
      if (filters.startDate) {
        (where.date as Prisma.DateTimeFilter).gte = startOfDay(filters.startDate);
      }
      if (filters.endDate) {
        (where.date as Prisma.DateTimeFilter).lte = endOfDay(filters.endDate);
      }
    }

    if (filters.status) {
      where.status = filters.status as any;
    }

    const { skip, take } = buildPrismaArgs({
      page: filters.page,
      pageSize: filters.pageSize,
    });

    const [records, total] = await Promise.all([
      this.prisma.attendance.findMany({
        where,
        skip,
        take,
        orderBy: { date: 'desc' },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              department: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.attendance.count({ where }),
    ]);

    return {
      data: records,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async update(
    id: string,
    data: {
      checkIn?: Date;
      checkOut?: Date;
      status?: string;
      notes?: string;
    },
    performedById: string,
  ) {
    const existing = await this.prisma.attendance.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError('Attendance record not found');
    }

    const updateData: Prisma.AttendanceUpdateInput = {};

    if (data.checkIn !== undefined) updateData.checkIn = data.checkIn;
    if (data.checkOut !== undefined) updateData.checkOut = data.checkOut;
    if (data.status !== undefined) updateData.status = data.status as any;
    if (data.notes !== undefined) updateData.notes = data.notes;

    // Recalculate hours if checkIn or checkOut changed
    const finalCheckIn = data.checkIn ?? existing.checkIn;
    const finalCheckOut = data.checkOut ?? existing.checkOut;

    if (finalCheckIn && finalCheckOut) {
      const { hoursWorked, overtimeHours } = calculateHoursWorked(
        finalCheckIn,
        finalCheckOut,
      );
      updateData.hoursWorked = new Prisma.Decimal(hoursWorked);
      updateData.overtimeHours = new Prisma.Decimal(overtimeHours);
    }

    updateData.approvedBy = { connect: { id: performedById } };

    const updated = await this.prisma.attendance.update({
      where: { id },
      data: updateData,
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
    });

    await this.activityLog.log({
      entityType: 'Attendance',
      entityId: id,
      action: 'ATTENDANCE_UPDATED',
      changes: data as unknown as Prisma.InputJsonValue,
      performedById,
    });

    return updated;
  }

  async getSummary(
    month: string,
    departmentId?: string,
    employeeId?: string,
  ) {
    // Parse YYYY-MM
    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr!, 10);
    const monthNum = parseInt(monthStr!, 10);

    const startDate = new Date(year, monthNum - 1, 1);
    const endDate = new Date(year, monthNum, 0); // Last day of month

    const totalWorkdays = calculateWeekdays(startDate, endDate);

    // Build employee filter
    const employeeWhere: Prisma.EmployeeWhereInput = {
      status: 'ACTIVE',
      deletedAt: null,
    };
    if (departmentId) employeeWhere.departmentId = departmentId;
    if (employeeId) employeeWhere.id = employeeId;

    const employees = await this.prisma.employee.findMany({
      where: employeeWhere,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        department: { select: { id: true, name: true } },
      },
    });

    // Get all attendance records for the period
    const attendanceRecords = await this.prisma.attendance.findMany({
      where: {
        date: { gte: startOfDay(startDate), lte: endOfDay(endDate) },
        employeeId: employeeId
          ? employeeId
          : departmentId
            ? { in: employees.map((e) => e.id) }
            : undefined,
      },
    });

    // Group by employee
    const recordsByEmployee = new Map<string, typeof attendanceRecords>();
    for (const record of attendanceRecords) {
      const existing = recordsByEmployee.get(record.employeeId);
      if (existing) {
        existing.push(record);
      } else {
        recordsByEmployee.set(record.employeeId, [record]);
      }
    }

    return employees.map((emp) => {
      const records = recordsByEmployee.get(emp.id) || [];

      const presentDays = records.filter(
        (r) => r.status === 'PRESENT' || r.status === 'LATE',
      ).length;
      const lateDays = records.filter((r) => r.status === 'LATE').length;
      const halfDays = records.filter((r) => r.status === 'HALF_DAY').length;
      const absentDays = totalWorkdays - presentDays - halfDays;

      const totalHours = records.reduce(
        (sum, r) => sum + (r.hoursWorked ? Number(r.hoursWorked) : 0),
        0,
      );
      const totalOvertime = records.reduce(
        (sum, r) => sum + Number(r.overtimeHours),
        0,
      );

      const attendanceRate =
        totalWorkdays > 0
          ? Math.round(((presentDays + halfDays * 0.5) / totalWorkdays) * 10000) / 100
          : 0;

      return {
        employeeId: emp.id,
        employeeName: `${emp.firstName} ${emp.lastName}`,
        department: emp.department?.name ?? null,
        totalDays: totalWorkdays,
        presentDays,
        absentDays: Math.max(0, absentDays),
        lateDays,
        halfDays,
        totalHours: Math.round(totalHours * 100) / 100,
        overtimeHours: Math.round(totalOvertime * 100) / 100,
        attendanceRate,
      };
    });
  }

  async getToday(departmentId?: string) {
    const today = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());

    const employeeWhere: Prisma.EmployeeWhereInput = {
      status: 'ACTIVE',
      deletedAt: null,
    };
    if (departmentId) employeeWhere.departmentId = departmentId;

    const [totalEmployees, todayRecords, approvedLeaves] = await Promise.all([
      this.prisma.employee.count({ where: employeeWhere }),
      this.prisma.attendance.findMany({
        where: {
          date: today,
          ...(departmentId
            ? { employee: { departmentId } }
            : {}),
        },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              department: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.leaveRequest.count({
        where: {
          status: 'APPROVED',
          startDate: { lte: todayEnd },
          endDate: { gte: today },
          ...(departmentId
            ? { employee: { departmentId } }
            : {}),
        },
      }),
    ]);

    const checkedIn = todayRecords.length;
    const lateCount = todayRecords.filter((r) => r.status === 'LATE').length;
    const notCheckedIn = totalEmployees - checkedIn - approvedLeaves;

    // Build full employee list with status
    const allEmployees = await this.prisma.employee.findMany({
      where: employeeWhere,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        department: { select: { id: true, name: true } },
      },
      orderBy: { firstName: 'asc' },
    });

    // Get employees on approved leave today
    const onLeaveRequests = await this.prisma.leaveRequest.findMany({
      where: {
        status: 'APPROVED',
        startDate: { lte: todayEnd },
        endDate: { gte: today },
        ...(departmentId
          ? { employee: { departmentId } }
          : {}),
      },
      select: { employeeId: true },
    });
    const onLeaveIds = new Set(onLeaveRequests.map((l) => l.employeeId));

    const employees = allEmployees.map((emp) => {
      const attendanceRecord = todayRecords.find((r) => r.employeeId === emp.id);
      let todayStatus: string;

      if (attendanceRecord) {
        todayStatus = attendanceRecord.status;
      } else if (onLeaveIds.has(emp.id)) {
        todayStatus = 'ON_LEAVE';
      } else {
        todayStatus = 'NOT_CHECKED_IN';
      }

      return {
        ...emp,
        todayStatus,
        checkIn: attendanceRecord?.checkIn ?? null,
        checkOut: attendanceRecord?.checkOut ?? null,
      };
    });

    return {
      summary: {
        totalEmployees,
        checkedIn,
        notCheckedIn: Math.max(0, notCheckedIn),
        onLeave: approvedLeaves,
        late: lateCount,
      },
      employees,
    };
  }
}
