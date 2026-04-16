import type { PrismaClient, Prisma } from '@prisma/client';
import type { ActivityLogService } from './activity-log.service.js';
import { calculateMeta, buildPrismaArgs } from '../utils/pagination.js';
import { startOfDay, endOfDay } from '../utils/date.js';
import { NotFoundError, ConflictError, ValidationError } from '../errors/index.js';

export class ShiftService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly activityLog: ActivityLogService,
  ) {}

  async create(
    data: {
      name: string;
      date: Date;
      startTime: Date;
      endTime: Date;
      departmentId?: string;
      assigneeId?: string;
      notes?: string;
      capacity?: number;
    },
    createdById: string,
  ) {
    const shift = await this.prisma.shift.create({
      data: {
        name: data.name,
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
        departmentId: data.departmentId,
        assigneeId: data.assigneeId,
        notes: data.notes,
        capacity: data.capacity ?? 1,
        createdById,
      },
      include: {
        department: true,
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await this.activityLog.log({
      entityType: 'Shift',
      entityId: shift.id,
      action: 'SHIFT_CREATED',
      changes: data as unknown as Prisma.InputJsonValue,
      performedById: createdById,
    });

    return shift;
  }

  async findAll(filters: {
    startDate?: Date;
    endDate?: Date;
    departmentId?: string;
    employeeId?: string;
    status?: string;
    page: number;
    pageSize: number;
  }) {
    const where: Prisma.ShiftWhereInput = {};

    if (filters.startDate || filters.endDate) {
      where.date = {};
      if (filters.startDate) {
        where.date.gte = startOfDay(filters.startDate);
      }
      if (filters.endDate) {
        where.date.lte = endOfDay(filters.endDate);
      }
    }

    if (filters.departmentId) {
      where.departmentId = filters.departmentId;
    }

    if (filters.status) {
      where.status = filters.status as Prisma.EnumShiftStatusFilter;
    }

    if (filters.employeeId) {
      where.assignments = {
        some: { employeeId: filters.employeeId },
      };
    }

    const { skip, take } = buildPrismaArgs({
      page: filters.page,
      pageSize: filters.pageSize,
    });

    const [shifts, total] = await Promise.all([
      this.prisma.shift.findMany({
        where,
        skip,
        take,
        orderBy: { date: 'desc' },
        include: {
          department: { select: { id: true, name: true } },
          assignments: {
            include: {
              employee: { select: { id: true, firstName: true, lastName: true } },
            },
          },
        },
      }),
      this.prisma.shift.count({ where }),
    ]);

    return {
      data: shifts,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async findById(id: string) {
    const shift = await this.prisma.shift.findUnique({
      where: { id },
      include: {
        department: true,
        assignments: {
          include: {
            employee: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!shift) {
      throw new NotFoundError('Shift not found');
    }

    return shift;
  }

  async update(
    id: string,
    data: {
      name?: string;
      date?: Date;
      startTime?: Date;
      endTime?: Date;
      departmentId?: string;
      assigneeId?: string;
      notes?: string;
      capacity?: number;
      status?: string;
    },
  ) {
    const existing = await this.prisma.shift.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundError('Shift not found');
    }

    if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
      throw new ConflictError(
        `Cannot update shift with status ${existing.status}`,
      );
    }

    return this.prisma.shift.update({
      where: { id },
      data: data as Prisma.ShiftUpdateInput,
      include: {
        department: { select: { id: true, name: true } },
        assignments: {
          include: {
            employee: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });
  }

  async cancel(id: string, performedById: string) {
    const shift = await this.prisma.shift.findUnique({
      where: { id },
      include: { assignments: true },
    });

    if (!shift) {
      throw new NotFoundError('Shift not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // Set all assignments to DECLINED
      if (shift.assignments.length > 0) {
        await tx.shiftAssignment.updateMany({
          where: { shiftId: id },
          data: { status: 'DECLINED' },
        });
      }

      return tx.shift.update({
        where: { id },
        data: { status: 'CANCELLED', filledCount: 0 },
        include: {
          department: { select: { id: true, name: true } },
          assignments: {
            include: {
              employee: { select: { id: true, firstName: true, lastName: true } },
            },
          },
        },
      });
    });

    await this.activityLog.log({
      entityType: 'Shift',
      entityId: id,
      action: 'SHIFT_CANCELLED',
      performedById,
    });

    return updated;
  }

  async assign(shiftId: string, employeeId: string, performedById: string) {
    const [shift, employee] = await Promise.all([
      this.prisma.shift.findUnique({
        where: { id: shiftId },
        include: { assignments: true },
      }),
      this.prisma.employee.findUnique({ where: { id: employeeId } }),
    ]);

    if (!shift) {
      throw new NotFoundError('Shift not found');
    }

    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    if (employee.status !== 'ACTIVE') {
      throw new ValidationError('Employee is not active');
    }

    if (shift.status === 'CANCELLED' || shift.status === 'COMPLETED') {
      throw new ConflictError(
        `Cannot assign to shift with status ${shift.status}`,
      );
    }

    if (shift.filledCount >= shift.capacity) {
      throw new ConflictError('Shift is already at full capacity');
    }

    // Check if employee is already assigned
    const existingAssignment = shift.assignments.find(
      (a) => a.employeeId === employeeId,
    );
    if (existingAssignment) {
      throw new ConflictError('Employee is already assigned to this shift');
    }

    // Check for overlapping shifts on the same date/time
    const overlapping = await this.prisma.shiftAssignment.findFirst({
      where: {
        employeeId,
        status: { notIn: ['DECLINED'] },
        shift: {
          date: shift.date,
          startTime: { lt: shift.endTime },
          endTime: { gt: shift.startTime },
          id: { not: shiftId },
        },
      },
    });

    if (overlapping) {
      throw new ConflictError(
        'Employee has an overlapping shift assignment at this time',
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const assignment = await tx.shiftAssignment.create({
        data: {
          shiftId,
          employeeId,
          status: 'ASSIGNED',
        },
        include: {
          employee: { select: { id: true, firstName: true, lastName: true, email: true } },
          shift: {
            include: {
              department: { select: { id: true, name: true } },
            },
          },
        },
      });

      await tx.shift.update({
        where: { id: shiftId },
        data: { filledCount: { increment: 1 } },
      });

      return assignment;
    });

    await this.activityLog.log({
      entityType: 'ShiftAssignment',
      entityId: result.id,
      action: 'SHIFT_ASSIGNMENT_CREATED',
      changes: { shiftId, employeeId } as unknown as Prisma.InputJsonValue,
      performedById,
    });

    return result;
  }

  async updateAssignment(
    assignmentId: string,
    status: string,
    performedById: string,
  ) {
    const assignment = await this.prisma.shiftAssignment.findUnique({
      where: { id: assignmentId },
      include: { shift: true },
    });

    if (!assignment) {
      throw new NotFoundError('Shift assignment not found');
    }

    const updateData: Prisma.ShiftAssignmentUpdateInput = { status: status as any };

    if (status === 'CONFIRMED') {
      updateData.confirmedAt = new Date();
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.shiftAssignment.update({
        where: { id: assignmentId },
        data: updateData,
        include: {
          employee: { select: { id: true, firstName: true, lastName: true } },
          shift: true,
        },
      });

      if (status === 'DECLINED') {
        await tx.shift.update({
          where: { id: assignment.shiftId },
          data: { filledCount: { decrement: 1 } },
        });
      }

      return updated;
    });

    await this.activityLog.log({
      entityType: 'ShiftAssignment',
      entityId: assignmentId,
      action: 'SHIFT_ASSIGNMENT_UPDATED',
      changes: { status, previousStatus: assignment.status } as unknown as Prisma.InputJsonValue,
      performedById,
    });

    return result;
  }

  async getCalendarEvents(start: Date, end: Date, departmentId?: string) {
    const where: Prisma.ShiftWhereInput = {
      date: {
        gte: startOfDay(start),
        lte: endOfDay(end),
      },
    };

    if (departmentId) {
      where.departmentId = departmentId;
    }

    const shifts = await this.prisma.shift.findMany({
      where,
      include: {
        department: { select: { id: true, name: true } },
        assignments: {
          include: {
            employee: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    return shifts.map((shift) => {
      const statusColors: Record<string, string> = {
        SCHEDULED: '#3b82f6',
        IN_PROGRESS: '#f59e0b',
        COMPLETED: '#10b981',
        CANCELLED: '#ef4444',
      };

      return {
        id: shift.id,
        title: shift.name,
        start: shift.startTime,
        end: shift.endTime,
        status: shift.status,
        department: shift.department?.name ?? null,
        capacity: shift.capacity,
        filledCount: shift.filledCount,
        assignments: shift.assignments.map((a) => ({
          employeeId: a.employee.id,
          employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
          status: a.status,
        })),
        color: (statusColors[shift.status] || statusColors['SCHEDULED'])!,
      };
    });
  }
}
