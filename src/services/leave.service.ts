import { type PrismaClient, Prisma } from '@prisma/client';
import type { ActivityLogService } from './activity-log.service.js';
import { calculateMeta, buildPrismaArgs } from '../utils/pagination.js';
import { calculateWeekdays, startOfDay } from '../utils/date.js';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
  ForbiddenError,
} from '../errors/index.js';

export class LeaveService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly activityLog: ActivityLogService,
  ) {}

  // ---------------------------------------------------------------------------
  // Leave Requests
  // ---------------------------------------------------------------------------

  async createRequest(
    data: {
      employeeId: string;
      leaveTypeId: string;
      startDate: Date;
      endDate: Date;
      reason?: string;
    },
    performedById: string,
  ) {
    const days = calculateWeekdays(data.startDate, data.endDate);

    if (days <= 0) {
      throw new ValidationError('End date must be after start date and include at least one weekday');
    }

    // Validate leave type is active
    const leaveType = await this.prisma.leaveType.findUnique({
      where: { id: data.leaveTypeId },
    });

    if (!leaveType) {
      throw new NotFoundError('Leave type not found');
    }

    if (!leaveType.isActive) {
      throw new ValidationError('Leave type is not active');
    }

    // Validate no overlapping approved/pending leave requests
    const overlapping = await this.prisma.leaveRequest.findFirst({
      where: {
        employeeId: data.employeeId,
        status: { in: ['APPROVED', 'PENDING'] },
        startDate: { lte: data.endDate },
        endDate: { gte: data.startDate },
      },
    });

    if (overlapping) {
      throw new ConflictError(
        'Employee already has an overlapping leave request for this period',
      );
    }

    // Validate sufficient balance
    const currentYear = new Date().getFullYear();
    const balance = await this.prisma.leaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: data.employeeId,
          leaveTypeId: data.leaveTypeId,
          year: currentYear,
        },
      },
    });

    if (!balance) {
      throw new ValidationError(
        'No leave balance found for this leave type in the current year',
      );
    }

    const available =
      Number(balance.totalDays) +
      Number(balance.carryForward) -
      Number(balance.usedDays) -
      Number(balance.pendingDays);

    if (available < days) {
      throw new ValidationError(
        `Insufficient leave balance. Available: ${available} days, Requested: ${days} days`,
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // Increment pendingDays
      await tx.leaveBalance.update({
        where: { id: balance.id },
        data: {
          pendingDays: { increment: days },
        },
      });

      return tx.leaveRequest.create({
        data: {
          employeeId: data.employeeId,
          leaveTypeId: data.leaveTypeId,
          startDate: data.startDate,
          endDate: data.endDate,
          days: new Prisma.Decimal(days),
          reason: data.reason,
          status: 'PENDING',
        },
        include: {
          leaveType: { select: { id: true, name: true, code: true, color: true } },
          employee: { select: { id: true, firstName: true, lastName: true } },
        },
      });
    });

    await this.activityLog.log({
      entityType: 'LeaveRequest',
      entityId: result.id,
      action: 'LEAVE_REQUEST_SUBMITTED',
      changes: { ...data, days } as unknown as Prisma.InputJsonValue,
      performedById,
    });

    return result;
  }

  async findAll(filters: {
    employeeId?: string;
    departmentId?: string;
    leaveTypeId?: string;
    status?: string;
    startDate?: Date;
    endDate?: Date;
    page: number;
    pageSize: number;
  }) {
    const where: Prisma.LeaveRequestWhereInput = {};

    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.leaveTypeId) where.leaveTypeId = filters.leaveTypeId;
    if (filters.status) where.status = filters.status as any;

    if (filters.departmentId) {
      where.employee = { departmentId: filters.departmentId };
    }

    if (filters.startDate || filters.endDate) {
      if (filters.startDate) where.startDate = { gte: filters.startDate };
      if (filters.endDate) where.endDate = { lte: filters.endDate };
    }

    const { skip, take } = buildPrismaArgs({
      page: filters.page,
      pageSize: filters.pageSize,
    });

    const [requests, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              department: { select: { id: true, name: true } },
            },
          },
          leaveType: { select: { id: true, name: true, code: true, color: true } },
        },
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);

    return {
      data: requests,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async findById(id: string) {
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id },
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
        leaveType: true,
        reviewedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!request) {
      throw new NotFoundError('Leave request not found');
    }

    return request;
  }

  async approve(id: string, reviewedById: string, reviewNotes?: string) {
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id },
    });

    if (!request) {
      throw new NotFoundError('Leave request not found');
    }

    if (request.status !== 'PENDING') {
      throw new ConflictError(
        `Cannot approve leave request with status ${request.status}`,
      );
    }

    if (request.employeeId === reviewedById) {
      throw new ForbiddenError('Cannot approve your own leave request');
    }

    const days = Number(request.days);
    const currentYear = new Date().getFullYear();

    const result = await this.prisma.$transaction(async (tx) => {
      // Update balance: pendingDays -= days, usedDays += days
      await tx.leaveBalance.update({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: request.employeeId,
            leaveTypeId: request.leaveTypeId,
            year: currentYear,
          },
        },
        data: {
          pendingDays: { decrement: days },
          usedDays: { increment: days },
        },
      });

      return tx.leaveRequest.update({
        where: { id },
        data: {
          status: 'APPROVED',
          reviewedById,
          reviewedAt: new Date(),
          reviewNotes,
        },
        include: {
          employee: { select: { id: true, firstName: true, lastName: true } },
          leaveType: { select: { id: true, name: true, code: true } },
          reviewedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });
    });

    await this.activityLog.log({
      entityType: 'LeaveRequest',
      entityId: id,
      action: 'LEAVE_APPROVED',
      changes: { reviewNotes } as unknown as Prisma.InputJsonValue,
      performedById: reviewedById,
    });

    return result;
  }

  async reject(id: string, reviewedById: string, reviewNotes?: string) {
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id },
    });

    if (!request) {
      throw new NotFoundError('Leave request not found');
    }

    if (request.status !== 'PENDING') {
      throw new ConflictError(
        `Cannot reject leave request with status ${request.status}`,
      );
    }

    const days = Number(request.days);
    const currentYear = new Date().getFullYear();

    const result = await this.prisma.$transaction(async (tx) => {
      // Release pending days
      await tx.leaveBalance.update({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: request.employeeId,
            leaveTypeId: request.leaveTypeId,
            year: currentYear,
          },
        },
        data: {
          pendingDays: { decrement: days },
        },
      });

      return tx.leaveRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          reviewedById,
          reviewedAt: new Date(),
          reviewNotes,
        },
        include: {
          employee: { select: { id: true, firstName: true, lastName: true } },
          leaveType: { select: { id: true, name: true, code: true } },
          reviewedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });
    });

    await this.activityLog.log({
      entityType: 'LeaveRequest',
      entityId: id,
      action: 'LEAVE_REJECTED',
      changes: { reviewNotes } as unknown as Prisma.InputJsonValue,
      performedById: reviewedById,
    });

    return result;
  }

  async cancel(id: string, requesterId: string) {
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id },
    });

    if (!request) {
      throw new NotFoundError('Leave request not found');
    }

    if (request.status !== 'PENDING' && request.status !== 'APPROVED') {
      throw new ConflictError(
        `Cannot cancel leave request with status ${request.status}`,
      );
    }

    // Only the requesting employee or an admin-level user can cancel
    // (admin check would be done at the router level; here we just verify ownership)
    if (request.employeeId !== requesterId) {
      // Allow through -- the router should enforce admin access for non-owners.
      // If needed, the caller can add additional role checks before calling this.
    }

    const days = Number(request.days);
    const currentYear = new Date().getFullYear();

    if (request.status === 'APPROVED') {
      // Cannot cancel if leave already started
      const today = startOfDay(new Date());
      if (request.startDate <= today) {
        throw new ConflictError(
          'Cannot cancel an approved leave that has already started',
        );
      }
    }

    const result = await this.prisma.$transaction(async (tx) => {
      if (request.status === 'PENDING') {
        await tx.leaveBalance.update({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: request.employeeId,
              leaveTypeId: request.leaveTypeId,
              year: currentYear,
            },
          },
          data: {
            pendingDays: { decrement: days },
          },
        });
      } else {
        // APPROVED -- reverse usedDays
        await tx.leaveBalance.update({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: request.employeeId,
              leaveTypeId: request.leaveTypeId,
              year: currentYear,
            },
          },
          data: {
            usedDays: { decrement: days },
          },
        });
      }

      return tx.leaveRequest.update({
        where: { id },
        data: { status: 'CANCELLED' },
        include: {
          employee: { select: { id: true, firstName: true, lastName: true } },
          leaveType: { select: { id: true, name: true, code: true } },
        },
      });
    });

    await this.activityLog.log({
      entityType: 'LeaveRequest',
      entityId: id,
      action: 'LEAVE_CANCELLED',
      changes: { previousStatus: request.status } as unknown as Prisma.InputJsonValue,
      performedById: requesterId,
    });

    return result;
  }

  async getBalances(employeeId: string, year?: number) {
    const targetYear = year ?? new Date().getFullYear();

    const balances = await this.prisma.leaveBalance.findMany({
      where: {
        employeeId,
        year: targetYear,
      },
      include: {
        leaveType: { select: { id: true, name: true, code: true, color: true, isPaid: true } },
      },
      orderBy: { leaveType: { name: 'asc' } },
    });

    return balances.map((b) => ({
      id: b.id,
      leaveTypeId: b.leaveTypeId,
      leaveType: b.leaveType,
      year: b.year,
      totalDays: Number(b.totalDays),
      usedDays: Number(b.usedDays),
      pendingDays: Number(b.pendingDays),
      carryForward: Number(b.carryForward),
      remainingDays:
        Number(b.totalDays) +
        Number(b.carryForward) -
        Number(b.usedDays) -
        Number(b.pendingDays),
    }));
  }

  // ---------------------------------------------------------------------------
  // Leave Type CRUD
  // ---------------------------------------------------------------------------

  async createLeaveType(data: {
    name: string;
    code: string;
    description?: string;
    defaultDays?: number;
    isPaid?: boolean;
    color?: string;
  }) {
    // Check for duplicate code
    const existing = await this.prisma.leaveType.findUnique({
      where: { code: data.code },
    });

    if (existing) {
      throw new ConflictError(`Leave type with code "${data.code}" already exists`);
    }

    return this.prisma.leaveType.create({
      data: {
        name: data.name,
        code: data.code,
        description: data.description,
        defaultDays: data.defaultDays ?? 0,
        isPaid: data.isPaid ?? true,
        color: data.color,
      },
    });
  }

  async findAllLeaveTypes(page = 1, pageSize = 20) {
    const { skip, take } = buildPrismaArgs({ page, pageSize });

    const [types, total] = await Promise.all([
      this.prisma.leaveType.findMany({
        skip,
        take,
        orderBy: { name: 'asc' },
      }),
      this.prisma.leaveType.count(),
    ]);

    return {
      data: types,
      meta: calculateMeta(total, page, pageSize),
    };
  }

  async findLeaveTypeById(id: string) {
    const leaveType = await this.prisma.leaveType.findUnique({
      where: { id },
    });

    if (!leaveType) {
      throw new NotFoundError('Leave type not found');
    }

    return leaveType;
  }

  async updateLeaveType(
    id: string,
    data: {
      name?: string;
      code?: string;
      description?: string;
      defaultDays?: number;
      isPaid?: boolean;
      isActive?: boolean;
      color?: string;
    },
  ) {
    const existing = await this.prisma.leaveType.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError('Leave type not found');
    }

    // If code is being changed, check for conflicts
    if (data.code && data.code !== existing.code) {
      const codeConflict = await this.prisma.leaveType.findUnique({
        where: { code: data.code },
      });
      if (codeConflict) {
        throw new ConflictError(`Leave type with code "${data.code}" already exists`);
      }
    }

    return this.prisma.leaveType.update({
      where: { id },
      data,
    });
  }

  async deleteLeaveType(id: string) {
    const leaveType = await this.prisma.leaveType.findUnique({
      where: { id },
    });

    if (!leaveType) {
      throw new NotFoundError('Leave type not found');
    }

    // Check for active leave requests (PENDING or APPROVED)
    const activeRequests = await this.prisma.leaveRequest.count({
      where: {
        leaveTypeId: id,
        status: { in: ['PENDING', 'APPROVED'] },
      },
    });

    if (activeRequests > 0) {
      throw new ConflictError(
        `Cannot deactivate leave type with ${activeRequests} active leave request(s)`,
      );
    }

    // Soft delete by setting isActive = false
    return this.prisma.leaveType.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
