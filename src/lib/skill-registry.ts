/**
 * forge-hr Skill Registry
 *
 * Agent-callable catalogue. Each skill wraps an existing service method —
 * no new business logic here. Powers two endpoints:
 *   - GET  /api/v1/info             (returns AgentCard.skills)
 *   - POST /api/v1/tools/:skillId   (single-entry dispatcher)
 *
 * This module uses the same constructor-injection pattern as the rest of
 * forge-hr, so skills are bound at app startup via `createSkillRegistry(prisma)`.
 */

import type { PrismaClient } from '@prisma/client';
import { z, ZodTypeAny } from 'zod';
import { EmployeeService } from '../services/employee.service.js';
import { DepartmentService } from '../services/department.service.js';
import { PositionService } from '../services/position.service.js';
import { AttendanceService } from '../services/attendance.service.js';
import { LeaveService } from '../services/leave.service.js';
import { ShiftService } from '../services/shift.service.js';
import { SkillService } from '../services/skill.service.js';
import { ReportService } from '../services/report.service.js';
import { DashboardService } from '../services/dashboard.service.js';
import { ActivityLogService } from '../services/activity-log.service.js';

export type SkillCategory = 'read' | 'write';

export interface SkillUser {
  sub: string;
  email: string;
  role: string;
  orgId?: string;
}

export interface SkillContext {
  user: SkillUser;
  args: Record<string, unknown>;
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  category: SkillCategory;
  inputSchema: Record<string, unknown>;
  endpoint: { method: string; path: string };
  validator: ZodTypeAny;
  handler: (ctx: SkillContext) => Promise<unknown>;
}

// JSON Schema helpers
const str = { type: 'string' } as const;
const int = { type: 'integer' } as const;
const num = { type: 'number' } as const;
const bool = { type: 'boolean' } as const;
const uuid = { type: 'string', format: 'uuid' } as const;
const dt = { type: 'string', format: 'date-time' } as const;
const arrStr = { type: 'array', items: { type: 'string' } } as const;

// Enums (match Prisma casing)
const employeeTypeEnum = z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN', 'VOLUNTEER']);
const employeeStatusEnum = z.enum(['ACTIVE', 'ON_LEAVE', 'TERMINATED', 'SUSPENDED']);
const genderEnum = z.enum(['MALE', 'FEMALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY']);
const salaryFreqEnum = z.enum(['HOURLY', 'MONTHLY', 'ANNUALLY']);
const attendanceStatusEnum = z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'HOLIDAY', 'WEEKEND']);
const leaveStatusEnum = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']);

// Pagination helpers
const paginationProps = {
  page: int,
  pageSize: int,
  sortBy: str,
  sortOrder: { enum: ['asc', 'desc'] as const },
};
const paginationZod = {
  page: z.number().int().positive().optional().default(1),
  pageSize: z.number().int().min(1).max(100).optional().default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
};

export interface SkillRegistry {
  SKILLS: readonly Skill[];
  SKILL_BY_ID: ReadonlyMap<string, Skill>;
  getSkillCardEntries: () => Array<Omit<Skill, 'validator' | 'handler'>>;
}

export function createSkillRegistry(prisma: PrismaClient): SkillRegistry {
  const activityLog = new ActivityLogService(prisma);
  const employeeService = new EmployeeService(prisma, activityLog);
  const departmentService = new DepartmentService(prisma);
  const positionService = new PositionService(prisma);
  const attendanceService = new AttendanceService(prisma, activityLog);
  const leaveService = new LeaveService(prisma, activityLog);
  const shiftService = new ShiftService(prisma, activityLog);
  const skillService = new SkillService(prisma);
  const reportService = new ReportService(prisma);
  const dashboardService = new DashboardService(prisma);

  const skills: Skill[] = [];
  const defineSkill = (s: Skill): Skill => {
    skills.push(s);
    return s;
  };

  // ───────────────────────── EMPLOYEE ─────────────────────────

  defineSkill({
    id: 'employee.create',
    name: 'Create Employee',
    description: 'Create a new employee or volunteer profile.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/employees' },
    inputSchema: {
      type: 'object',
      properties: {
        firstName: str, lastName: str, email: str, phone: str,
        type: { enum: ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN', 'VOLUNTEER'] },
        employeeId: str,
        departmentId: uuid, positionId: uuid, managerId: uuid,
        dateOfBirth: dt, gender: str,
        address: str, city: str, state: str, country: str,
        emergencyContactName: str, emergencyContactPhone: str,
        hireDate: dt, avatarUrl: str, bio: str,
        salary: num, salaryFrequency: str, tags: arrStr,
      },
      required: ['firstName', 'lastName', 'email', 'type', 'employeeId'],
      additionalProperties: false,
    },
    validator: z.object({
      firstName: z.string().min(1).max(100),
      lastName: z.string().min(1).max(100),
      email: z.string().email(),
      phone: z.string().optional(),
      type: employeeTypeEnum,
      employeeId: z.string().min(1),
      departmentId: z.string().uuid().optional(),
      positionId: z.string().uuid().optional(),
      managerId: z.string().uuid().optional(),
      dateOfBirth: z.string().optional(),
      gender: genderEnum.optional(),
      address: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      emergencyContactName: z.string().optional(),
      emergencyContactPhone: z.string().optional(),
      hireDate: z.string().optional(),
      avatarUrl: z.string().url().optional(),
      bio: z.string().optional(),
      salary: z.number().positive().optional(),
      salaryFrequency: salaryFreqEnum.optional(),
      tags: z.array(z.string()).optional(),
    }),
    handler: async ({ user, args }) => {
      const a = args as any;
      const data = {
        ...a,
        dateOfBirth: a.dateOfBirth ? new Date(a.dateOfBirth) : undefined,
        hireDate: a.hireDate ? new Date(a.hireDate) : undefined,
      };
      return employeeService.create(data, user.sub);
    },
  });

  defineSkill({
    id: 'employee.list',
    name: 'List Employees',
    description: 'Paginated list of employees with optional search, department, position, type, status, manager, and tag filters.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/employees' },
    inputSchema: {
      type: 'object',
      properties: {
        ...paginationProps,
        search: str, departmentId: uuid, positionId: uuid, type: str, status: str,
        managerId: uuid, tags: { type: 'string', description: 'Comma-separated tag list' },
        includeTerminated: bool,
      },
      additionalProperties: false,
    },
    validator: z.object({
      ...paginationZod,
      search: z.string().optional(),
      departmentId: z.string().uuid().optional(),
      positionId: z.string().uuid().optional(),
      type: employeeTypeEnum.optional(),
      status: employeeStatusEnum.optional(),
      managerId: z.string().uuid().optional(),
      tags: z.string().optional(),
      includeTerminated: z.boolean().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return employeeService.findAll({
        search: a.search,
        departmentId: a.departmentId,
        positionId: a.positionId,
        type: a.type,
        status: a.status,
        managerId: a.managerId,
        tags: a.tags,
        includeTerminated: a.includeTerminated,
        page: a.page ?? 1,
        pageSize: a.pageSize ?? 20,
        sortBy: a.sortBy,
        sortOrder: a.sortOrder,
      });
    },
  });

  defineSkill({
    id: 'employee.get',
    name: 'Get Employee',
    description: 'Get an employee by id with leave balances, recent attendance, onboarding progress, and skill count.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/employees/:id' },
    inputSchema: { type: 'object', properties: { id: uuid }, required: ['id'], additionalProperties: false },
    validator: z.object({ id: z.string().uuid() }),
    handler: async ({ args }) => employeeService.findById(args.id as string),
  });

  defineSkill({
    id: 'employee.update',
    name: 'Update Employee',
    description: 'Update an employee profile by id.',
    category: 'write',
    endpoint: { method: 'PUT', path: '/api/v1/employees/:id' },
    inputSchema: {
      type: 'object',
      properties: {
        id: uuid, firstName: str, lastName: str, email: str, phone: str,
        type: str, employeeId: str, departmentId: uuid, positionId: uuid, managerId: uuid,
        dateOfBirth: dt, gender: str, address: str, city: str, state: str, country: str,
        emergencyContactName: str, emergencyContactPhone: str, hireDate: dt,
        avatarUrl: str, bio: str, salary: num, salaryFrequency: str, tags: arrStr,
      },
      required: ['id'],
      additionalProperties: false,
    },
    validator: z.object({
      id: z.string().uuid(),
      firstName: z.string().min(1).max(100).optional(),
      lastName: z.string().min(1).max(100).optional(),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      type: employeeTypeEnum.optional(),
      employeeId: z.string().min(1).optional(),
      departmentId: z.string().uuid().nullable().optional(),
      positionId: z.string().uuid().nullable().optional(),
      managerId: z.string().uuid().nullable().optional(),
      dateOfBirth: z.string().nullable().optional(),
      gender: genderEnum.nullable().optional(),
      address: z.string().nullable().optional(),
      city: z.string().nullable().optional(),
      state: z.string().nullable().optional(),
      country: z.string().nullable().optional(),
      emergencyContactName: z.string().nullable().optional(),
      emergencyContactPhone: z.string().nullable().optional(),
      hireDate: z.string().optional(),
      avatarUrl: z.string().url().nullable().optional(),
      bio: z.string().nullable().optional(),
      salary: z.number().positive().nullable().optional(),
      salaryFrequency: salaryFreqEnum.nullable().optional(),
      tags: z.array(z.string()).optional(),
    }),
    handler: async ({ user, args }) => {
      const { id, ...rest } = args as any;
      const data = {
        ...rest,
        dateOfBirth: rest.dateOfBirth ? new Date(rest.dateOfBirth) : rest.dateOfBirth,
        hireDate: rest.hireDate ? new Date(rest.hireDate) : rest.hireDate,
      };
      return employeeService.update(id, data, user.sub);
    },
  });

  defineSkill({
    id: 'employee.terminate',
    name: 'Terminate Employee',
    description: 'Terminate (soft-delete) an employee with optional reason and termination date.',
    category: 'write',
    endpoint: { method: 'DELETE', path: '/api/v1/employees/:id' },
    inputSchema: {
      type: 'object',
      properties: { id: uuid, terminationDate: dt, reason: str },
      required: ['id'],
      additionalProperties: false,
    },
    validator: z.object({
      id: z.string().uuid(),
      terminationDate: z.string().optional(),
      reason: z.string().optional(),
    }),
    handler: async ({ user, args }) => {
      const a = args as any;
      return employeeService.terminate(
        a.id,
        {
          terminationDate: a.terminationDate ? new Date(a.terminationDate) : undefined,
          reason: a.reason,
        },
        user.sub,
      );
    },
  });

  defineSkill({
    id: 'employee.attendance',
    name: 'List Employee Attendance',
    description: 'Attendance history for an employee within an optional date range and status filter.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/employees/:id/attendance' },
    inputSchema: {
      type: 'object',
      properties: {
        id: uuid, startDate: dt, endDate: dt, status: str,
        page: int, pageSize: int,
      },
      required: ['id'],
      additionalProperties: false,
    },
    validator: z.object({
      id: z.string().uuid(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      status: attendanceStatusEnum.optional(),
      page: z.number().int().positive().optional().default(1),
      pageSize: z.number().int().min(1).max(100).optional().default(20),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return employeeService.getAttendance(a.id, {
        startDate: a.startDate ? new Date(a.startDate) : undefined,
        endDate: a.endDate ? new Date(a.endDate) : undefined,
        status: a.status,
        page: a.page ?? 1,
        pageSize: a.pageSize ?? 20,
      });
    },
  });

  defineSkill({
    id: 'employee.leaves',
    name: 'List Employee Leaves',
    description: 'Leave request history for an employee with optional status and year filters.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/employees/:id/leaves' },
    inputSchema: {
      type: 'object',
      properties: { id: uuid, status: str, year: int, page: int, pageSize: int },
      required: ['id'],
      additionalProperties: false,
    },
    validator: z.object({
      id: z.string().uuid(),
      status: leaveStatusEnum.optional(),
      leaveTypeId: z.string().uuid().optional(),
      page: z.number().int().positive().optional().default(1),
      pageSize: z.number().int().min(1).max(100).optional().default(20),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return employeeService.getLeaves(a.id, {
        status: a.status,
        leaveTypeId: a.leaveTypeId,
        page: a.page ?? 1,
        pageSize: a.pageSize ?? 20,
      });
    },
  });

  defineSkill({
    id: 'employee.direct_reports',
    name: 'Direct Reports',
    description: 'Get the direct-reports tree under an employee (optionally N levels deep).',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/employees/:id/direct-reports' },
    inputSchema: {
      type: 'object',
      properties: { id: uuid, depth: int },
      required: ['id'],
      additionalProperties: false,
    },
    validator: z.object({
      id: z.string().uuid(),
      depth: z.number().int().min(1).max(5).optional().default(1),
    }),
    handler: async ({ args }) =>
      employeeService.getDirectReports(args.id as string, (args.depth as number) ?? 1),
  });

  // ──────────────────────── DEPARTMENT ────────────────────────

  defineSkill({
    id: 'department.create',
    name: 'Create Department',
    description: 'Create a new department with an optional parent and department head.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/departments' },
    inputSchema: {
      type: 'object',
      properties: { name: str, code: str, description: str, parentId: uuid, headId: uuid },
      required: ['name', 'code'],
      additionalProperties: false,
    },
    validator: z.object({
      name: z.string().min(1).max(200),
      code: z.string().min(1).max(50),
      description: z.string().optional(),
      parentId: z.string().uuid().optional(),
      headId: z.string().uuid().optional(),
    }),
    handler: async ({ args }) => departmentService.create(args as any),
  });

  defineSkill({
    id: 'department.list',
    name: 'List Departments',
    description: 'Paginated list of departments with optional active-only and search filters.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/departments' },
    inputSchema: {
      type: 'object',
      properties: { ...paginationProps, isActive: bool, search: str },
      additionalProperties: false,
    },
    validator: z.object({
      ...paginationZod,
      isActive: z.boolean().optional(),
      search: z.string().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return departmentService.findAll({
        isActive: a.isActive,
        search: a.search,
        page: a.page ?? 1,
        pageSize: a.pageSize ?? 20,
        sortBy: a.sortBy,
        sortOrder: a.sortOrder,
      });
    },
  });

  defineSkill({
    id: 'department.get',
    name: 'Get Department',
    description: 'Get a department by id with employee count and children.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/departments/:id' },
    inputSchema: { type: 'object', properties: { id: uuid }, required: ['id'], additionalProperties: false },
    validator: z.object({ id: z.string().uuid() }),
    handler: async ({ args }) => departmentService.findById(args.id as string),
  });

  defineSkill({
    id: 'department.tree',
    name: 'Department Tree',
    description: 'Full organizational tree of departments with nested children.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/departments/tree' },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    validator: z.object({}),
    handler: async () => departmentService.getTree(),
  });

  defineSkill({
    id: 'department.update',
    name: 'Update Department',
    description: 'Update a department by id.',
    category: 'write',
    endpoint: { method: 'PUT', path: '/api/v1/departments/:id' },
    inputSchema: {
      type: 'object',
      properties: { id: uuid, name: str, description: str, parentId: uuid, headId: uuid, isActive: bool },
      required: ['id'],
      additionalProperties: false,
    },
    validator: z.object({
      id: z.string().uuid(),
      name: z.string().min(1).max(200).optional(),
      description: z.string().nullable().optional(),
      parentId: z.string().uuid().nullable().optional(),
      headId: z.string().uuid().nullable().optional(),
      isActive: z.boolean().optional(),
    }),
    handler: async ({ args }) => {
      const { id, ...rest } = args as any;
      return departmentService.update(id, rest);
    },
  });

  defineSkill({
    id: 'department.deactivate',
    name: 'Deactivate Department',
    description: 'Mark a department inactive.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/departments/:id/deactivate' },
    inputSchema: { type: 'object', properties: { id: uuid }, required: ['id'], additionalProperties: false },
    validator: z.object({ id: z.string().uuid() }),
    handler: async ({ args }) => departmentService.deactivate(args.id as string),
  });

  // ───────────────────────── POSITION ─────────────────────────

  defineSkill({
    id: 'position.create',
    name: 'Create Position',
    description: 'Create a new job position (title, level, salary band).',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/positions' },
    inputSchema: {
      type: 'object',
      properties: {
        title: str, code: str, description: str, level: str,
        departmentId: uuid, minSalary: num, maxSalary: num,
      },
      required: ['title'],
      additionalProperties: false,
    },
    validator: z.object({
      title: z.string().min(1).max(200),
      code: z.string().optional(),
      description: z.string().optional(),
      level: z.string().optional(),
      departmentId: z.string().uuid().optional(),
      minSalary: z.number().nonnegative().optional(),
      maxSalary: z.number().nonnegative().optional(),
    }),
    handler: async ({ args }) => positionService.create(args as any),
  });

  defineSkill({
    id: 'position.list',
    name: 'List Positions',
    description: 'Paginated list of positions with optional department and search filters.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/positions' },
    inputSchema: {
      type: 'object',
      properties: { ...paginationProps, departmentId: uuid, isActive: bool, search: str },
      additionalProperties: false,
    },
    validator: z.object({
      ...paginationZod,
      departmentId: z.string().uuid().optional(),
      isActive: z.boolean().optional(),
      search: z.string().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return positionService.findAll({
        departmentId: a.departmentId,
        isActive: a.isActive,
        search: a.search,
        page: a.page ?? 1,
        pageSize: a.pageSize ?? 20,
        sortBy: a.sortBy,
        sortOrder: a.sortOrder,
      });
    },
  });

  defineSkill({
    id: 'position.get',
    name: 'Get Position',
    description: 'Get a position by id.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/positions/:id' },
    inputSchema: { type: 'object', properties: { id: uuid }, required: ['id'], additionalProperties: false },
    validator: z.object({ id: z.string().uuid() }),
    handler: async ({ args }) => positionService.findById(args.id as string),
  });

  defineSkill({
    id: 'position.update',
    name: 'Update Position',
    description: 'Update a position by id.',
    category: 'write',
    endpoint: { method: 'PUT', path: '/api/v1/positions/:id' },
    inputSchema: {
      type: 'object',
      properties: {
        id: uuid, title: str, description: str, level: str,
        departmentId: uuid, minSalary: num, maxSalary: num, isActive: bool,
      },
      required: ['id'],
      additionalProperties: false,
    },
    validator: z.object({
      id: z.string().uuid(),
      title: z.string().min(1).max(200).optional(),
      description: z.string().nullable().optional(),
      level: z.string().nullable().optional(),
      departmentId: z.string().uuid().nullable().optional(),
      minSalary: z.number().nonnegative().nullable().optional(),
      maxSalary: z.number().nonnegative().nullable().optional(),
      isActive: z.boolean().optional(),
    }),
    handler: async ({ args }) => {
      const { id, ...rest } = args as any;
      return positionService.update(id, rest);
    },
  });

  defineSkill({
    id: 'position.deactivate',
    name: 'Deactivate Position',
    description: 'Mark a position inactive.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/positions/:id/deactivate' },
    inputSchema: { type: 'object', properties: { id: uuid }, required: ['id'], additionalProperties: false },
    validator: z.object({ id: z.string().uuid() }),
    handler: async ({ args }) => positionService.deactivate(args.id as string),
  });

  // ──────────────────────── ATTENDANCE ────────────────────────

  defineSkill({
    id: 'attendance.check_in',
    name: 'Check In',
    description: 'Record an employee check-in for today; returns the attendance record.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/attendance/check-in' },
    inputSchema: {
      type: 'object',
      properties: { employeeId: uuid, notes: str },
      required: ['employeeId'],
      additionalProperties: false,
    },
    validator: z.object({ employeeId: z.string().uuid(), notes: z.string().optional() }),
    handler: async ({ user, args }) =>
      attendanceService.checkIn(args.employeeId as string, args.notes as string | undefined, user.sub),
  });

  defineSkill({
    id: 'attendance.check_out',
    name: 'Check Out',
    description: 'Record an employee check-out; computes hours worked and overtime.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/attendance/check-out' },
    inputSchema: {
      type: 'object',
      properties: { employeeId: uuid, notes: str },
      required: ['employeeId'],
      additionalProperties: false,
    },
    validator: z.object({ employeeId: z.string().uuid(), notes: z.string().optional() }),
    handler: async ({ user, args }) =>
      attendanceService.checkOut(args.employeeId as string, args.notes as string | undefined, user.sub),
  });

  defineSkill({
    id: 'attendance.list',
    name: 'List Attendance',
    description: 'Paginated attendance records filtered by employee, department, date, or status.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/attendance' },
    inputSchema: {
      type: 'object',
      properties: {
        employeeId: uuid, departmentId: uuid,
        date: dt, startDate: dt, endDate: dt, status: str,
        page: int, pageSize: int,
      },
      additionalProperties: false,
    },
    validator: z.object({
      employeeId: z.string().uuid().optional(),
      departmentId: z.string().uuid().optional(),
      date: z.string().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      status: attendanceStatusEnum.optional(),
      page: z.number().int().positive().optional().default(1),
      pageSize: z.number().int().min(1).max(100).optional().default(20),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return attendanceService.findAll({
        employeeId: a.employeeId,
        departmentId: a.departmentId,
        date: a.date ? new Date(a.date) : undefined,
        startDate: a.startDate ? new Date(a.startDate) : undefined,
        endDate: a.endDate ? new Date(a.endDate) : undefined,
        status: a.status,
        page: a.page ?? 1,
        pageSize: a.pageSize ?? 20,
      });
    },
  });

  defineSkill({
    id: 'attendance.today',
    name: 'Today Attendance',
    description: 'Today\'s attendance snapshot (present / absent / late) optionally scoped by department.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/attendance/today' },
    inputSchema: {
      type: 'object',
      properties: { departmentId: uuid },
      additionalProperties: false,
    },
    validator: z.object({ departmentId: z.string().uuid().optional() }),
    handler: async ({ args }) => attendanceService.getToday(args.departmentId as string | undefined),
  });

  defineSkill({
    id: 'attendance.summary',
    name: 'Attendance Summary',
    description: 'Aggregated attendance summary for a given month (totals, averages, per-employee breakdown).',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/attendance/summary' },
    inputSchema: {
      type: 'object',
      properties: {
        month: { type: 'string', description: 'YYYY-MM' },
        departmentId: uuid,
        employeeId: uuid,
      },
      required: ['month'],
      additionalProperties: false,
    },
    validator: z.object({
      month: z.string().regex(/^\d{4}-\d{2}$/, 'expected YYYY-MM'),
      departmentId: z.string().uuid().optional(),
      employeeId: z.string().uuid().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return attendanceService.getSummary(a.month, a.departmentId, a.employeeId);
    },
  });

  // ────────────────────────── LEAVE ──────────────────────────

  defineSkill({
    id: 'leave.submit',
    name: 'Submit Leave Request',
    description: 'Submit a new leave request; validates balance and overlapping requests.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/leave-requests' },
    inputSchema: {
      type: 'object',
      properties: {
        employeeId: uuid, leaveTypeId: uuid,
        startDate: dt, endDate: dt, reason: str,
      },
      required: ['employeeId', 'leaveTypeId', 'startDate', 'endDate'],
      additionalProperties: false,
    },
    validator: z.object({
      employeeId: z.string().uuid(),
      leaveTypeId: z.string().uuid(),
      startDate: z.string(),
      endDate: z.string(),
      reason: z.string().optional(),
    }),
    handler: async ({ user, args }) => {
      const a = args as any;
      return leaveService.createRequest(
        {
          employeeId: a.employeeId,
          leaveTypeId: a.leaveTypeId,
          startDate: new Date(a.startDate),
          endDate: new Date(a.endDate),
          reason: a.reason,
        },
        user.sub,
      );
    },
  });

  defineSkill({
    id: 'leave.list',
    name: 'List Leave Requests',
    description: 'Paginated leave requests filtered by employee, department, type, status, or date range.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/leave-requests' },
    inputSchema: {
      type: 'object',
      properties: {
        employeeId: uuid, departmentId: uuid, leaveTypeId: uuid, status: str,
        startDate: dt, endDate: dt,
        page: int, pageSize: int,
      },
      additionalProperties: false,
    },
    validator: z.object({
      employeeId: z.string().uuid().optional(),
      departmentId: z.string().uuid().optional(),
      leaveTypeId: z.string().uuid().optional(),
      status: leaveStatusEnum.optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      page: z.number().int().positive().optional().default(1),
      pageSize: z.number().int().min(1).max(100).optional().default(20),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return leaveService.findAll({
        employeeId: a.employeeId,
        departmentId: a.departmentId,
        leaveTypeId: a.leaveTypeId,
        status: a.status,
        startDate: a.startDate ? new Date(a.startDate) : undefined,
        endDate: a.endDate ? new Date(a.endDate) : undefined,
        page: a.page ?? 1,
        pageSize: a.pageSize ?? 20,
      });
    },
  });

  defineSkill({
    id: 'leave.get',
    name: 'Get Leave Request',
    description: 'Get a leave request by id.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/leave-requests/:id' },
    inputSchema: { type: 'object', properties: { id: uuid }, required: ['id'], additionalProperties: false },
    validator: z.object({ id: z.string().uuid() }),
    handler: async ({ args }) => leaveService.findById(args.id as string),
  });

  defineSkill({
    id: 'leave.approve',
    name: 'Approve Leave Request',
    description: 'Approve a pending leave request; updates balance used days.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/leave-requests/:id/approve' },
    inputSchema: {
      type: 'object',
      properties: { id: uuid, reviewNotes: str },
      required: ['id'],
      additionalProperties: false,
    },
    validator: z.object({ id: z.string().uuid(), reviewNotes: z.string().optional() }),
    handler: async ({ user, args }) =>
      leaveService.approve(args.id as string, user.sub, args.reviewNotes as string | undefined),
  });

  defineSkill({
    id: 'leave.reject',
    name: 'Reject Leave Request',
    description: 'Reject a pending leave request; releases pending balance.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/leave-requests/:id/reject' },
    inputSchema: {
      type: 'object',
      properties: { id: uuid, reviewNotes: str },
      required: ['id'],
      additionalProperties: false,
    },
    validator: z.object({ id: z.string().uuid(), reviewNotes: z.string().optional() }),
    handler: async ({ user, args }) =>
      leaveService.reject(args.id as string, user.sub, args.reviewNotes as string | undefined),
  });

  defineSkill({
    id: 'leave.cancel',
    name: 'Cancel Leave Request',
    description: 'Cancel a leave request (by requester or admin); reverses balance usage.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/leave-requests/:id/cancel' },
    inputSchema: { type: 'object', properties: { id: uuid }, required: ['id'], additionalProperties: false },
    validator: z.object({ id: z.string().uuid() }),
    handler: async ({ user, args }) =>
      leaveService.cancel(args.id as string, user.sub),
  });

  defineSkill({
    id: 'leave.balances',
    name: 'Get Leave Balances',
    description: 'Leave balances for an employee, optionally for a specific year.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/employees/:id/leave-balances' },
    inputSchema: {
      type: 'object',
      properties: { employeeId: uuid, year: int },
      required: ['employeeId'],
      additionalProperties: false,
    },
    validator: z.object({
      employeeId: z.string().uuid(),
      year: z.number().int().optional(),
    }),
    handler: async ({ args }) =>
      leaveService.getBalances(args.employeeId as string, args.year as number | undefined),
  });

  // ────────────────────────── SHIFT ──────────────────────────

  defineSkill({
    id: 'shift.create',
    name: 'Create Shift',
    description: 'Create a new shift slot on a given date with start/end time and optional capacity.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/shifts' },
    inputSchema: {
      type: 'object',
      properties: {
        name: str, date: dt, startTime: dt, endTime: dt,
        departmentId: uuid, assigneeId: uuid, notes: str, capacity: int,
      },
      required: ['name', 'date', 'startTime', 'endTime'],
      additionalProperties: false,
    },
    validator: z.object({
      name: z.string().min(1),
      date: z.string(),
      startTime: z.string(),
      endTime: z.string(),
      departmentId: z.string().uuid().optional(),
      assigneeId: z.string().uuid().optional(),
      notes: z.string().optional(),
      capacity: z.number().int().min(1).optional(),
    }),
    handler: async ({ user, args }) => {
      const a = args as any;
      return shiftService.create(
        {
          name: a.name,
          date: new Date(a.date),
          startTime: new Date(a.startTime),
          endTime: new Date(a.endTime),
          departmentId: a.departmentId,
          assigneeId: a.assigneeId,
          notes: a.notes,
          capacity: a.capacity,
        },
        user.sub,
      );
    },
  });

  defineSkill({
    id: 'shift.list',
    name: 'List Shifts',
    description: 'Paginated shifts filtered by date range, department, employee, or status.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/shifts' },
    inputSchema: {
      type: 'object',
      properties: {
        startDate: dt, endDate: dt, departmentId: uuid, employeeId: uuid, status: str,
        page: int, pageSize: int,
      },
      additionalProperties: false,
    },
    validator: z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      departmentId: z.string().uuid().optional(),
      employeeId: z.string().uuid().optional(),
      status: z.string().optional(),
      page: z.number().int().positive().optional().default(1),
      pageSize: z.number().int().min(1).max(100).optional().default(20),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return shiftService.findAll({
        startDate: a.startDate ? new Date(a.startDate) : undefined,
        endDate: a.endDate ? new Date(a.endDate) : undefined,
        departmentId: a.departmentId,
        employeeId: a.employeeId,
        status: a.status,
        page: a.page ?? 1,
        pageSize: a.pageSize ?? 20,
      });
    },
  });

  defineSkill({
    id: 'shift.assign',
    name: 'Assign Shift',
    description: 'Assign an employee to a shift slot.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/shifts/:id/assign' },
    inputSchema: {
      type: 'object',
      properties: { id: uuid, employeeId: uuid },
      required: ['id', 'employeeId'],
      additionalProperties: false,
    },
    validator: z.object({ id: z.string().uuid(), employeeId: z.string().uuid() }),
    handler: async ({ user, args }) =>
      shiftService.assign(args.id as string, args.employeeId as string, user.sub),
  });

  defineSkill({
    id: 'shift.cancel',
    name: 'Cancel Shift',
    description: 'Cancel a scheduled shift.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/shifts/:id/cancel' },
    inputSchema: { type: 'object', properties: { id: uuid }, required: ['id'], additionalProperties: false },
    validator: z.object({ id: z.string().uuid() }),
    handler: async ({ user, args }) =>
      shiftService.cancel(args.id as string, user.sub),
  });

  defineSkill({
    id: 'shift.calendar',
    name: 'Shift Calendar',
    description: 'Calendar-style shift events for a date range, optionally scoped by department.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/shifts/calendar' },
    inputSchema: {
      type: 'object',
      properties: { start: dt, end: dt, departmentId: uuid },
      required: ['start', 'end'],
      additionalProperties: false,
    },
    validator: z.object({
      start: z.string(),
      end: z.string(),
      departmentId: z.string().uuid().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return shiftService.getCalendarEvents(new Date(a.start), new Date(a.end), a.departmentId);
    },
  });

  // ────────────────────────── SKILL ──────────────────────────

  defineSkill({
    id: 'skill.list',
    name: 'List Skills',
    description: 'Paginated list of skills in the catalog.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/skills' },
    inputSchema: {
      type: 'object',
      properties: { page: int, pageSize: int, category: str, search: str },
      additionalProperties: false,
    },
    validator: z.object({
      page: z.number().int().positive().optional().default(1),
      pageSize: z.number().int().min(1).max(100).optional().default(20),
      category: z.string().optional(),
      search: z.string().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return skillService.findAll({
        category: a.category,
        search: a.search,
        page: a.page ?? 1,
        pageSize: a.pageSize ?? 20,
      });
    },
  });

  defineSkill({
    id: 'skill.create',
    name: 'Create Skill',
    description: 'Create a new skill definition in the catalog.',
    category: 'write',
    endpoint: { method: 'POST', path: '/api/v1/skills' },
    inputSchema: {
      type: 'object',
      properties: { name: str, category: str, description: str },
      required: ['name'],
      additionalProperties: false,
    },
    validator: z.object({
      name: z.string().min(1),
      category: z.string().optional(),
      description: z.string().optional(),
    }),
    handler: async ({ args }) => skillService.create(args as any),
  });

  // ────────────────────────── REPORTS ──────────────────────────

  defineSkill({
    id: 'report.headcount',
    name: 'Headcount Report',
    description: 'Current headcount broken down by department, employee type, and status.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/reports/headcount' },
    inputSchema: {
      type: 'object',
      properties: { departmentId: uuid, asOfDate: dt },
      additionalProperties: false,
    },
    validator: z.object({
      departmentId: z.string().uuid().optional(),
      asOfDate: z.string().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return reportService.getHeadcount(a.departmentId, a.asOfDate ? new Date(a.asOfDate) : undefined);
    },
  });

  defineSkill({
    id: 'report.attendance_rate',
    name: 'Attendance Rate Report',
    description: 'Attendance rate (present %, absent %, late %) for a date range.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/reports/attendance-rate' },
    inputSchema: {
      type: 'object',
      properties: { startDate: dt, endDate: dt, departmentId: uuid, employeeId: uuid },
      required: ['startDate', 'endDate'],
      additionalProperties: false,
    },
    validator: z.object({
      startDate: z.string(),
      endDate: z.string(),
      departmentId: z.string().uuid().optional(),
      employeeId: z.string().uuid().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return reportService.getAttendanceRate(
        new Date(a.startDate),
        new Date(a.endDate),
        a.departmentId,
        a.employeeId,
      );
    },
  });

  defineSkill({
    id: 'report.leave_summary',
    name: 'Leave Summary Report',
    description: 'Leave utilization for a year, optionally scoped by department or leave type.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/reports/leave-summary' },
    inputSchema: {
      type: 'object',
      properties: { year: int, departmentId: uuid, leaveTypeId: uuid },
      additionalProperties: false,
    },
    validator: z.object({
      year: z.number().int().optional(),
      departmentId: z.string().uuid().optional(),
      leaveTypeId: z.string().uuid().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return reportService.getLeaveSummary(a.year, a.departmentId, a.leaveTypeId);
    },
  });

  defineSkill({
    id: 'report.turnover',
    name: 'Turnover Report',
    description: 'Employee turnover (new hires, terminations, rate) for a date range.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/reports/turnover' },
    inputSchema: {
      type: 'object',
      properties: { startDate: dt, endDate: dt, departmentId: uuid },
      required: ['startDate', 'endDate'],
      additionalProperties: false,
    },
    validator: z.object({
      startDate: z.string(),
      endDate: z.string(),
      departmentId: z.string().uuid().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return reportService.getTurnover(new Date(a.startDate), new Date(a.endDate), a.departmentId);
    },
  });

  defineSkill({
    id: 'report.skills_matrix',
    name: 'Skills Matrix Report',
    description: 'Matrix of employees by skill and proficiency, optionally scoped by department or category.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/reports/skills-matrix' },
    inputSchema: {
      type: 'object',
      properties: { departmentId: uuid, category: str },
      additionalProperties: false,
    },
    validator: z.object({
      departmentId: z.string().uuid().optional(),
      category: z.string().optional(),
    }),
    handler: async ({ args }) => {
      const a = args as any;
      return reportService.getSkillsMatrix(a.departmentId, a.category);
    },
  });

  // ────────────────────────── DASHBOARD ──────────────────────────

  defineSkill({
    id: 'dashboard.overview',
    name: 'HR Dashboard',
    description: 'Top-level HR dashboard: totals, today\'s attendance, pending leaves, upcoming shifts.',
    category: 'read',
    endpoint: { method: 'GET', path: '/api/v1/dashboard' },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    validator: z.object({}),
    handler: async () => dashboardService.getOverview(),
  });

  // ────────────────────────── EXPORTS ──────────────────────────

  const SKILL_BY_ID: ReadonlyMap<string, Skill> = new Map(skills.map((s) => [s.id, s]));

  const getSkillCardEntries = () =>
    skills.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      category: s.category,
      inputSchema: s.inputSchema,
      endpoint: s.endpoint,
    }));

  return {
    SKILLS: skills,
    SKILL_BY_ID,
    getSkillCardEntries,
  };
}
