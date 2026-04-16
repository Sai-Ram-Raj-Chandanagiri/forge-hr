import type { PrismaClient } from '@prisma/client';
import { NotFoundError, ConflictError } from '../errors/index.js';
import { calculateMeta, buildPrismaArgs } from '../utils/pagination.js';
import type { PaginationParams } from '../types/index.js';

interface DepartmentTreeNode {
  id: string;
  name: string;
  code: string;
  description: string | null;
  parentId: string | null;
  headId: string | null;
  isActive: boolean;
  _count: { employees: number };
  children: DepartmentTreeNode[];
}

export class DepartmentService {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: {
    name: string;
    code: string;
    description?: string;
    parentId?: string;
    headId?: string;
  }) {
    // Validate parentId if provided
    if (data.parentId) {
      const parent = await this.prisma.department.findUnique({
        where: { id: data.parentId },
      });
      if (!parent) {
        throw new NotFoundError('Parent department not found');
      }
    }

    // Check for duplicate code
    const existing = await this.prisma.department.findUnique({
      where: { code: data.code },
    });
    if (existing) {
      throw new ConflictError(`Department with code "${data.code}" already exists`);
    }

    return this.prisma.department.create({
      data: {
        name: data.name,
        code: data.code,
        description: data.description,
        parentId: data.parentId,
        headId: data.headId,
      },
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { employees: true } },
      },
    });
  }

  async findAll(filters: {
    isActive?: boolean;
    search?: string;
    page: number;
    pageSize: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Record<string, unknown> = {};

    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const pagination: PaginationParams = {
      page: filters.page,
      pageSize: filters.pageSize,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
    };
    const prismaArgs = buildPrismaArgs(pagination);

    const [departments, total] = await Promise.all([
      this.prisma.department.findMany({
        where,
        ...prismaArgs,
        orderBy: prismaArgs.orderBy ?? { name: 'asc' },
        include: {
          parent: { select: { id: true, name: true } },
          _count: { select: { employees: true } },
        },
      }),
      this.prisma.department.count({ where }),
    ]);

    return {
      data: departments,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async findById(id: string) {
    const department = await this.prisma.department.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, name: true } },
        children: { select: { id: true, name: true, code: true, isActive: true } },
        _count: { select: { employees: true, positions: true } },
      },
    });

    if (!department) {
      throw new NotFoundError('Department not found');
    }

    // Fetch head employee info if headId is set
    let head = null;
    if (department.headId) {
      head = await this.prisma.employee.findUnique({
        where: { id: department.headId },
        select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true },
      });
    }

    return { ...department, head };
  }

  async update(
    id: string,
    data: Partial<{
      name: string;
      code: string;
      description: string;
      parentId: string | null;
      headId: string | null;
      isActive: boolean;
    }>,
  ) {
    const existing = await this.prisma.department.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Department not found');
    }

    // If code is being changed, check for duplicates
    if (data.code && data.code !== existing.code) {
      const duplicate = await this.prisma.department.findUnique({
        where: { code: data.code },
      });
      if (duplicate) {
        throw new ConflictError(`Department with code "${data.code}" already exists`);
      }
    }

    // If parentId is being changed, validate it exists
    if (data.parentId !== undefined && data.parentId !== null) {
      const parent = await this.prisma.department.findUnique({
        where: { id: data.parentId },
      });
      if (!parent) {
        throw new NotFoundError('Parent department not found');
      }
    }

    return this.prisma.department.update({
      where: { id },
      data,
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { employees: true } },
      },
    });
  }

  async deactivate(id: string) {
    const department = await this.prisma.department.findUnique({ where: { id } });
    if (!department) {
      throw new NotFoundError('Department not found');
    }

    // Check for active employees
    const activeEmployeeCount = await this.prisma.employee.count({
      where: {
        departmentId: id,
        status: { not: 'TERMINATED' },
        deletedAt: null,
      },
    });

    if (activeEmployeeCount > 0) {
      throw new ConflictError(
        `Cannot deactivate department with ${activeEmployeeCount} active employee(s)`,
      );
    }

    return this.prisma.department.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async getTree() {
    const departments = await this.prisma.department.findMany({
      select: {
        id: true,
        name: true,
        code: true,
        description: true,
        parentId: true,
        headId: true,
        isActive: true,
        _count: { select: { employees: true } },
      },
      orderBy: { name: 'asc' },
    });

    // Build a map for O(n) tree construction
    const map = new Map<string, DepartmentTreeNode>();
    for (const dept of departments) {
      map.set(dept.id, { ...dept, children: [] });
    }

    const roots: DepartmentTreeNode[] = [];
    for (const dept of departments) {
      const node = map.get(dept.id)!;
      if (dept.parentId) {
        const parent = map.get(dept.parentId);
        if (parent) {
          parent.children.push(node);
        } else {
          // Parent not found (orphan), treat as root
          roots.push(node);
        }
      } else {
        roots.push(node);
      }
    }

    return roots;
  }

  async getEmployees(
    departmentId: string,
    filters: {
      type?: string;
      status?: string;
      page: number;
      pageSize: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    const where: Record<string, unknown> = {
      departmentId,
      deletedAt: null,
    };

    if (filters.type) {
      where.type = filters.type;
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

    const [employees, total] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        ...prismaArgs,
        orderBy: prismaArgs.orderBy ?? { lastName: 'asc' },
        include: {
          position: { select: { id: true, title: true, level: true } },
        },
      }),
      this.prisma.employee.count({ where }),
    ]);

    return {
      data: employees,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }
}
