import { type PrismaClient, Prisma } from '@prisma/client';
import { NotFoundError } from '../errors/index.js';
import { calculateMeta, buildPrismaArgs } from '../utils/pagination.js';
import { generateCSV, parseCSV } from '../utils/csv.js';
import type { PaginationParams } from '../types/index.js';
import type { ActivityLogService } from './activity-log.service.js';

export interface OrgNode {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeId: string;
  avatarUrl: string | null;
  position: { id: string; title: string } | null;
  department: { id: string; name: true } | null;
  directReports: OrgNode[];
}

export class EmployeeService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly activityLog: ActivityLogService,
  ) {}

  async create(
    data: {
      firstName: string;
      lastName: string;
      email: string;
      phone?: string;
      type?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | 'VOLUNTEER';
      employeeId: string;
      departmentId?: string;
      positionId?: string;
      managerId?: string;
      dateOfBirth?: Date;
      gender?: 'MALE' | 'FEMALE' | 'NON_BINARY' | 'PREFER_NOT_TO_SAY';
      address?: string;
      city?: string;
      state?: string;
      country?: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      hireDate?: Date;
      avatarUrl?: string;
      bio?: string;
      salary?: number | Prisma.Decimal;
      salaryFrequency?: 'HOURLY' | 'MONTHLY' | 'ANNUALLY';
      tags?: string[];
    },
    performedById: string,
  ) {
    const employee = await this.prisma.$transaction(async (tx) => {
      // Create the employee
      const created = await tx.employee.create({
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
          type: data.type,
          employeeId: data.employeeId,
          departmentId: data.departmentId,
          positionId: data.positionId,
          managerId: data.managerId,
          dateOfBirth: data.dateOfBirth,
          gender: data.gender,
          address: data.address,
          city: data.city,
          state: data.state,
          country: data.country,
          emergencyContactName: data.emergencyContactName,
          emergencyContactPhone: data.emergencyContactPhone,
          hireDate: data.hireDate ?? new Date(),
          avatarUrl: data.avatarUrl,
          bio: data.bio,
          salary: data.salary !== undefined ? new Prisma.Decimal(data.salary.toString()) : undefined,
          salaryFrequency: data.salaryFrequency,
          tags: data.tags ?? [],
        },
        include: {
          department: { select: { id: true, name: true, code: true } },
          position: { select: { id: true, title: true, level: true } },
        },
      });

      // Auto-generate leave balances for current year
      const currentYear = new Date().getFullYear();
      const activeLeaveTypes = await tx.leaveType.findMany({
        where: { isActive: true },
      });

      if (activeLeaveTypes.length > 0) {
        await tx.leaveBalance.createMany({
          data: activeLeaveTypes.map((lt) => ({
            employeeId: created.id,
            leaveTypeId: lt.id,
            year: currentYear,
            totalDays: new Prisma.Decimal(lt.defaultDays),
            usedDays: new Prisma.Decimal(0),
            pendingDays: new Prisma.Decimal(0),
            carryForward: new Prisma.Decimal(0),
          })),
        });
      }

      return created;
    });

    // Log activity outside the transaction
    await this.activityLog.log({
      entityType: 'EMPLOYEE',
      entityId: employee.id,
      action: 'EMPLOYEE_CREATED',
      changes: {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        employeeId: data.employeeId,
      } as unknown as Prisma.InputJsonValue,
      performedById,
    });

    return employee;
  }

  async findAll(filters: {
    search?: string;
    departmentId?: string;
    positionId?: string;
    type?: string;
    status?: string;
    managerId?: string;
    tags?: string;
    includeTerminated?: boolean;
    page: number;
    pageSize: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Record<string, unknown> = {};

    // By default, exclude soft-deleted employees
    if (!filters.includeTerminated) {
      where.deletedAt = null;
    }

    if (filters.search) {
      where.OR = [
        { firstName: { contains: filters.search, mode: 'insensitive' } },
        { lastName: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
        { employeeId: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    if (filters.departmentId) {
      where.departmentId = filters.departmentId;
    }
    if (filters.positionId) {
      where.positionId = filters.positionId;
    }
    if (filters.type) {
      where.type = filters.type;
    }
    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.managerId) {
      where.managerId = filters.managerId;
    }
    if (filters.tags) {
      const tagList = filters.tags.split(',').map((t) => t.trim()).filter(Boolean);
      if (tagList.length > 0) {
        where.tags = { hasSome: tagList };
      }
    }

    const pagination: PaginationParams = {
      page: filters.page,
      pageSize: filters.pageSize,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
    };
    const prismaArgs = buildPrismaArgs(pagination);

    const [employees, total] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        ...prismaArgs,
        orderBy: prismaArgs.orderBy ?? { lastName: 'asc' },
        include: {
          department: { select: { id: true, name: true } },
          position: { select: { id: true, title: true } },
        },
      }),
      this.prisma.employee.count({ where }),
    ]);

    return {
      data: employees,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async findById(id: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        department: { select: { id: true, name: true, code: true } },
        position: { select: { id: true, title: true, level: true } },
        manager: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    if (!employee || employee.deletedAt) {
      throw new NotFoundError('Employee not found');
    }

    // Fetch additional related data in parallel
    const currentYear = new Date().getFullYear();

    const [leaveBalances, recentAttendance, onboardingProgress, skillCount] =
      await Promise.all([
        this.prisma.leaveBalance.findMany({
          where: { employeeId: id, year: currentYear },
          include: {
            leaveType: { select: { id: true, name: true, code: true, color: true } },
          },
        }),
        this.prisma.attendance.findMany({
          where: { employeeId: id },
          orderBy: { date: 'desc' },
          take: 5,
        }),
        this.prisma.onboardingProgress.findMany({
          where: {
            employeeId: id,
            status: { in: ['NOT_STARTED', 'IN_PROGRESS'] },
          },
          include: {
            template: { select: { id: true, name: true } },
          },
        }),
        this.prisma.employeeSkill.count({ where: { employeeId: id } }),
      ]);

    return {
      ...employee,
      leaveBalances,
      recentAttendance,
      onboardingProgress,
      skillCount,
    };
  }

  async update(
    id: string,
    data: Partial<{
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
      type: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | 'VOLUNTEER';
      status: 'ACTIVE' | 'ON_LEAVE' | 'TERMINATED' | 'SUSPENDED';
      departmentId: string;
      positionId: string;
      managerId: string | null;
      dateOfBirth: Date;
      gender: 'MALE' | 'FEMALE' | 'NON_BINARY' | 'PREFER_NOT_TO_SAY';
      address: string;
      city: string;
      state: string;
      country: string;
      emergencyContactName: string;
      emergencyContactPhone: string;
      avatarUrl: string;
      bio: string;
      salary: number | Prisma.Decimal;
      salaryFrequency: 'HOURLY' | 'MONTHLY' | 'ANNUALLY';
      tags: string[];
    }>,
    performedById: string,
  ) {
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError('Employee not found');
    }

    // Build changes diff
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const [key, newValue] of Object.entries(data)) {
      const oldValue = (existing as Record<string, unknown>)[key];
      // Compare stringified values to handle Decimal and Date
      if (String(oldValue) !== String(newValue)) {
        changes[key] = { from: oldValue, to: newValue };
      }
    }

    const updateData: Record<string, unknown> = { ...data };
    if (data.salary !== undefined) {
      updateData.salary = new Prisma.Decimal(data.salary.toString());
    }

    const updated = await this.prisma.employee.update({
      where: { id },
      data: updateData,
      include: {
        department: { select: { id: true, name: true } },
        position: { select: { id: true, title: true } },
      },
    });

    if (Object.keys(changes).length > 0) {
      await this.activityLog.log({
        entityType: 'EMPLOYEE',
        entityId: id,
        action: 'EMPLOYEE_UPDATED',
        changes: changes as unknown as Prisma.InputJsonValue,
        performedById,
      });
    }

    return updated;
  }

  async terminate(
    id: string,
    data?: { terminationDate?: Date; reason?: string },
    performedById?: string,
  ) {
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError('Employee not found');
    }

    const now = new Date();
    const terminationDate = data?.terminationDate ?? now;

    await this.prisma.$transaction(async (tx) => {
      // Update employee status
      await tx.employee.update({
        where: { id },
        data: {
          status: 'TERMINATED',
          deletedAt: now,
          terminationDate,
        },
      });

      // Cancel future shift assignments
      const futureShiftAssignments = await tx.shiftAssignment.findMany({
        where: {
          employeeId: id,
          status: { in: ['ASSIGNED', 'CONFIRMED'] },
          shift: { date: { gt: now } },
        },
        select: { id: true },
      });

      if (futureShiftAssignments.length > 0) {
        await tx.shiftAssignment.updateMany({
          where: {
            id: { in: futureShiftAssignments.map((sa) => sa.id) },
          },
          data: { status: 'DECLINED' },
        });
      }

      // Cancel pending leave requests
      await tx.leaveRequest.updateMany({
        where: {
          employeeId: id,
          status: 'PENDING',
        },
        data: { status: 'CANCELLED' },
      });
    });

    if (performedById) {
      await this.activityLog.log({
        entityType: 'EMPLOYEE',
        entityId: id,
        action: 'EMPLOYEE_TERMINATED',
        changes: {
          reason: data?.reason ?? null,
          terminationDate: terminationDate.toISOString(),
        } as unknown as Prisma.InputJsonValue,
        performedById,
      });
    }
  }

  async getAttendance(
    employeeId: string,
    filters: {
      startDate?: Date;
      endDate?: Date;
      status?: string;
      page: number;
      pageSize: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    const where: Record<string, unknown> = { employeeId };

    if (filters.startDate || filters.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (filters.startDate) dateFilter.gte = filters.startDate;
      if (filters.endDate) dateFilter.lte = filters.endDate;
      where.date = dateFilter;
    }
    if (filters.status) {
      where.status = filters.status;
    }

    const pagination: PaginationParams = {
      page: filters.page,
      pageSize: filters.pageSize,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
    };
    const prismaArgs = buildPrismaArgs(pagination);

    const [records, total] = await Promise.all([
      this.prisma.attendance.findMany({
        where,
        ...prismaArgs,
        orderBy: prismaArgs.orderBy ?? { date: 'desc' },
      }),
      this.prisma.attendance.count({ where }),
    ]);

    return {
      data: records,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async getLeaves(
    employeeId: string,
    filters: {
      status?: string;
      leaveTypeId?: string;
      page: number;
      pageSize: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    const where: Record<string, unknown> = { employeeId };

    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.leaveTypeId) {
      where.leaveTypeId = filters.leaveTypeId;
    }

    const pagination: PaginationParams = {
      page: filters.page,
      pageSize: filters.pageSize,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
    };
    const prismaArgs = buildPrismaArgs(pagination);

    const [requests, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        ...prismaArgs,
        orderBy: prismaArgs.orderBy ?? { createdAt: 'desc' },
        include: {
          leaveType: { select: { id: true, name: true, code: true, color: true, isPaid: true } },
          reviewedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);

    return {
      data: requests,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async getSkills(employeeId: string) {
    return this.prisma.employeeSkill.findMany({
      where: { employeeId },
      include: {
        skill: { select: { id: true, name: true, category: true } },
      },
      orderBy: { skill: { name: 'asc' } },
    });
  }

  async getDocuments(employeeId: string, typeFilter?: string) {
    const where: Record<string, unknown> = { employeeId };
    if (typeFilter) {
      where.type = typeFilter;
    }

    return this.prisma.document.findMany({
      where,
      include: {
        uploadedBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getDirectReports(employeeId: string, depth = 1) {
    if (depth <= 0) {
      return [];
    }

    const fetchReports = async (managerId: string, currentDepth: number): Promise<OrgNode[]> => {
      if (currentDepth <= 0) return [];

      const reports = await this.prisma.employee.findMany({
        where: {
          managerId,
          deletedAt: null,
          status: { not: 'TERMINATED' },
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          employeeId: true,
          avatarUrl: true,
          position: { select: { id: true, title: true } },
          department: { select: { id: true, name: true } },
        },
        orderBy: { lastName: 'asc' },
      });

      const results: OrgNode[] = [];
      for (const report of reports) {
        const children = await fetchReports(report.id, currentDepth - 1);
        results.push({ ...report, directReports: children } as unknown as OrgNode);
      }

      return results;
    };

    return fetchReports(employeeId, depth);
  }

  async exportCSV(filters: {
    search?: string;
    departmentId?: string;
    positionId?: string;
    type?: string;
    status?: string;
  }) {
    const where: Record<string, unknown> = { deletedAt: null };

    if (filters.search) {
      where.OR = [
        { firstName: { contains: filters.search, mode: 'insensitive' } },
        { lastName: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
        { employeeId: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    if (filters.departmentId) where.departmentId = filters.departmentId;
    if (filters.positionId) where.positionId = filters.positionId;
    if (filters.type) where.type = filters.type;
    if (filters.status) where.status = filters.status;

    const employees = await this.prisma.employee.findMany({
      where,
      include: {
        department: { select: { name: true } },
        position: { select: { title: true } },
      },
      orderBy: { lastName: 'asc' },
    });

    type EmployeeRow = (typeof employees)[number];

    return generateCSV<EmployeeRow>(employees, [
      { header: 'Employee ID', accessor: 'employeeId' },
      { header: 'First Name', accessor: 'firstName' },
      { header: 'Last Name', accessor: 'lastName' },
      { header: 'Email', accessor: 'email' },
      { header: 'Phone', accessor: 'phone' },
      { header: 'Type', accessor: 'type' },
      { header: 'Status', accessor: 'status' },
      { header: 'Department', accessor: (row) => row.department?.name ?? '' },
      { header: 'Position', accessor: (row) => row.position?.title ?? '' },
      { header: 'Hire Date', accessor: (row) => row.hireDate.toISOString().split('T')[0] ?? '' },
      { header: 'City', accessor: 'city' },
      { header: 'State', accessor: 'state' },
      { header: 'Country', accessor: 'country' },
      { header: 'Tags', accessor: (row) => row.tags.join('; ') },
    ]);
  }

  async importCSV(
    buffer: Buffer,
    performedById: string,
  ): Promise<{ imported: number; skipped: number; errors: Array<{ row: number; error: string }> }> {
    const rows = parseCSV(buffer);

    let imported = 0;
    let skipped = 0;
    const errors: Array<{ row: number; error: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const rowNum = i + 2; // +2 because row 1 is header, data starts at row 2

      try {
        const firstName = row['First Name'] || row['firstName'];
        const lastName = row['Last Name'] || row['lastName'];
        const email = row['Email'] || row['email'];
        const employeeId = row['Employee ID'] || row['employeeId'];

        if (!firstName || !lastName || !email || !employeeId) {
          errors.push({ row: rowNum, error: 'Missing required fields: firstName, lastName, email, employeeId' });
          skipped++;
          continue;
        }

        // Check for existing employee by email or employeeId
        const existing = await this.prisma.employee.findFirst({
          where: {
            OR: [{ email }, { employeeId }],
          },
        });

        if (existing) {
          errors.push({ row: rowNum, error: `Employee with email "${email}" or ID "${employeeId}" already exists` });
          skipped++;
          continue;
        }

        // Resolve department by name if provided
        let departmentId: string | undefined;
        const deptName = row['Department'] || row['department'];
        if (deptName) {
          const dept = await this.prisma.department.findFirst({
            where: { name: { equals: deptName, mode: 'insensitive' } },
          });
          if (dept) {
            departmentId = dept.id;
          }
        }

        // Resolve position by title if provided
        let positionId: string | undefined;
        const posTitle = row['Position'] || row['position'];
        if (posTitle) {
          const pos = await this.prisma.position.findFirst({
            where: {
              title: { equals: posTitle, mode: 'insensitive' },
              ...(departmentId ? { departmentId } : {}),
            },
          });
          if (pos) {
            positionId = pos.id;
          }
        }

        const type = (row['Type'] || row['type'] || 'FULL_TIME') as
          | 'FULL_TIME'
          | 'PART_TIME'
          | 'CONTRACT'
          | 'INTERN'
          | 'VOLUNTEER';

        const hireDateStr = row['Hire Date'] || row['hireDate'];
        const hireDate = hireDateStr ? new Date(hireDateStr) : new Date();

        const tags = (row['Tags'] || row['tags'] || '')
          .split(';')
          .map((t: string) => t.trim())
          .filter(Boolean);

        await this.create(
          {
            firstName,
            lastName,
            email,
            employeeId,
            phone: row['Phone'] || row['phone'],
            type,
            departmentId,
            positionId,
            hireDate,
            city: row['City'] || row['city'],
            state: row['State'] || row['state'],
            country: row['Country'] || row['country'],
            tags,
          },
          performedById,
        );

        imported++;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        errors.push({ row: rowNum, error: message });
        skipped++;
      }
    }

    return { imported, skipped, errors };
  }
}
