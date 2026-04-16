import { z } from 'zod';

// ─── Enum values ──────────────────────────────────────────────────

const EmployeeType = z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN', 'VOLUNTEER']);
const EmployeeStatus = z.enum(['ACTIVE', 'ON_LEAVE', 'TERMINATED', 'SUSPENDED']);

// ─── Create Department ────────────────────────────────────────────

export const createDepartmentSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100),
    code: z
      .string()
      .min(1)
      .max(20)
      .regex(/^[A-Z0-9_]+$/, 'Code must be uppercase alphanumeric with underscores'),
    description: z.string().optional(),
    parentId: z.string().uuid().optional(),
    headId: z.string().uuid().optional(),
  }),
});

// ─── Update Department ────────────────────────────────────────────

export const updateDepartmentSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    code: z
      .string()
      .min(1)
      .max(20)
      .regex(/^[A-Z0-9_]+$/, 'Code must be uppercase alphanumeric with underscores')
      .optional(),
    description: z.string().nullable().optional(),
    parentId: z.string().uuid().nullable().optional(),
    headId: z.string().uuid().nullable().optional(),
    isActive: z.boolean().optional(),
  }),
});

// ─── List Departments ─────────────────────────────────────────────

export const listDepartmentsSchema = z.object({
  query: z.object({
    isActive: z
      .string()
      .transform((val) => val === 'true')
      .optional(),
    search: z.string().optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
});

// ─── Department Employees Query ───────────────────────────────────

export const departmentEmployeesQuery = z.object({
  query: z.object({
    type: EmployeeType.optional(),
    status: EmployeeStatus.optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
});
