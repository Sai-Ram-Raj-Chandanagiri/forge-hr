import { type PrismaClient, Prisma } from '@prisma/client';
import { NotFoundError, ConflictError } from '../errors/index.js';
import { calculateMeta, buildPrismaArgs } from '../utils/pagination.js';
import type { PaginationParams } from '../types/index.js';

export class PositionService {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: {
    title: string;
    departmentId: string;
    description?: string;
    level?: number;
    minSalary?: Prisma.Decimal | number;
    maxSalary?: Prisma.Decimal | number;
  }) {
    // Validate department exists
    const department = await this.prisma.department.findUnique({
      where: { id: data.departmentId },
    });
    if (!department) {
      throw new NotFoundError('Department not found');
    }

    return this.prisma.position.create({
      data: {
        title: data.title,
        departmentId: data.departmentId,
        description: data.description,
        level: data.level,
        minSalary: data.minSalary !== undefined ? new Prisma.Decimal(data.minSalary.toString()) : undefined,
        maxSalary: data.maxSalary !== undefined ? new Prisma.Decimal(data.maxSalary.toString()) : undefined,
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { employees: true } },
      },
    });
  }

  async findAll(filters: {
    departmentId?: string;
    isActive?: boolean;
    search?: string;
    page: number;
    pageSize: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Record<string, unknown> = {};

    if (filters.departmentId) {
      where.departmentId = filters.departmentId;
    }
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }
    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const pagination: PaginationParams = {
      page: filters.page,
      pageSize: filters.pageSize,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
    };
    const prismaArgs = buildPrismaArgs(pagination);

    const [positions, total] = await Promise.all([
      this.prisma.position.findMany({
        where,
        ...prismaArgs,
        orderBy: prismaArgs.orderBy ?? { title: 'asc' },
        include: {
          department: { select: { id: true, name: true } },
          _count: { select: { employees: true } },
        },
      }),
      this.prisma.position.count({ where }),
    ]);

    return {
      data: positions,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async findById(id: string) {
    const position = await this.prisma.position.findUnique({
      where: { id },
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { employees: true } },
      },
    });

    if (!position) {
      throw new NotFoundError('Position not found');
    }

    return position;
  }

  async update(
    id: string,
    data: Partial<{
      title: string;
      departmentId: string;
      description: string;
      level: number;
      minSalary: Prisma.Decimal | number;
      maxSalary: Prisma.Decimal | number;
      isActive: boolean;
    }>,
  ) {
    const existing = await this.prisma.position.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Position not found');
    }

    // If departmentId is changing, validate it exists
    if (data.departmentId && data.departmentId !== existing.departmentId) {
      const dept = await this.prisma.department.findUnique({
        where: { id: data.departmentId },
      });
      if (!dept) {
        throw new NotFoundError('Department not found');
      }
    }

    const updateData: Record<string, unknown> = { ...data };
    if (data.minSalary !== undefined) {
      updateData.minSalary = new Prisma.Decimal(data.minSalary.toString());
    }
    if (data.maxSalary !== undefined) {
      updateData.maxSalary = new Prisma.Decimal(data.maxSalary.toString());
    }

    return this.prisma.position.update({
      where: { id },
      data: updateData,
      include: {
        department: { select: { id: true, name: true } },
        _count: { select: { employees: true } },
      },
    });
  }

  async deactivate(id: string) {
    const position = await this.prisma.position.findUnique({ where: { id } });
    if (!position) {
      throw new NotFoundError('Position not found');
    }

    // Check for active employees in this position
    const activeEmployeeCount = await this.prisma.employee.count({
      where: {
        positionId: id,
        status: { not: 'TERMINATED' },
        deletedAt: null,
      },
    });

    if (activeEmployeeCount > 0) {
      throw new ConflictError(
        `Cannot deactivate position with ${activeEmployeeCount} active employee(s)`,
      );
    }

    return this.prisma.position.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
