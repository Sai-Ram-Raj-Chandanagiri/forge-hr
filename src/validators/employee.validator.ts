import { z } from 'zod';

// ─── Enum values (match Prisma casing exactly) ────────────────────

const EmployeeType = z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN', 'VOLUNTEER']);
const EmployeeStatus = z.enum(['ACTIVE', 'ON_LEAVE', 'TERMINATED', 'SUSPENDED']);
const Gender = z.enum(['MALE', 'FEMALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY']);
const SalaryFrequency = z.enum(['HOURLY', 'MONTHLY', 'ANNUALLY']);
const AttendanceStatus = z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'HOLIDAY', 'WEEKEND']);
const LeaveRequestStatus = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']);
const DocumentType = z.enum(['RESUME', 'ID_PROOF', 'CONTRACT', 'CERTIFICATE', 'OTHER']);

// ─── Create Employee ──────────────────────────────────────────────

export const createEmployeeSchema = z.object({
  body: z.object({
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    email: z.string().email(),
    phone: z.string().optional(),
    type: EmployeeType,
    employeeId: z.string().min(1),
    departmentId: z.string().uuid().optional(),
    positionId: z.string().uuid().optional(),
    managerId: z.string().uuid().optional(),
    dateOfBirth: z.string().datetime({ offset: true }).optional(),
    gender: Gender.optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    emergencyContactName: z.string().optional(),
    emergencyContactPhone: z.string().optional(),
    hireDate: z.string().datetime({ offset: true }).optional(),
    avatarUrl: z.string().url().optional(),
    bio: z.string().optional(),
    salary: z.number().positive().optional(),
    salaryFrequency: SalaryFrequency.optional(),
    tags: z.array(z.string()).optional(),
  }),
});

// ─── Update Employee ──────────────────────────────────────────────

export const updateEmployeeSchema = z.object({
  body: z.object({
    firstName: z.string().min(1).max(100).optional(),
    lastName: z.string().min(1).max(100).optional(),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    type: EmployeeType.optional(),
    employeeId: z.string().min(1).optional(),
    departmentId: z.string().uuid().nullable().optional(),
    positionId: z.string().uuid().nullable().optional(),
    managerId: z.string().uuid().nullable().optional(),
    dateOfBirth: z.string().datetime({ offset: true }).nullable().optional(),
    gender: Gender.nullable().optional(),
    address: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    state: z.string().nullable().optional(),
    country: z.string().nullable().optional(),
    emergencyContactName: z.string().nullable().optional(),
    emergencyContactPhone: z.string().nullable().optional(),
    hireDate: z.string().datetime({ offset: true }).optional(),
    avatarUrl: z.string().url().nullable().optional(),
    bio: z.string().nullable().optional(),
    salary: z.number().positive().nullable().optional(),
    salaryFrequency: SalaryFrequency.nullable().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

// ─── List Employees ───────────────────────────────────────────────

export const listEmployeesSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
    search: z.string().optional(),
    departmentId: z.string().uuid().optional(),
    positionId: z.string().uuid().optional(),
    type: EmployeeType.optional(),
    status: EmployeeStatus.optional(),
    managerId: z.string().uuid().optional(),
    tags: z.string().optional(), // comma-separated tag list from query string
    sortBy: z.string().optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    includeTerminated: z
      .string()
      .transform((val) => val === 'true')
      .optional(),
  }),
});

// ─── Employee ID Param ────────────────────────────────────────────

export const employeeIdParam = z.object({
  params: z.object({
    id: z.string().uuid('Invalid employee UUID'),
  }),
});

// ─── Delete / Terminate Employee ──────────────────────────────────

export const deleteEmployeeSchema = z.object({
  body: z
    .object({
      terminationDate: z.string().datetime({ offset: true }).optional(),
      reason: z.string().optional(),
    })
    .optional(),
});

// ─── Employee Attendance Query ────────────────────────────────────

export const employeeAttendanceQuery = z.object({
  query: z.object({
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
    status: AttendanceStatus.optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
});

// ─── Employee Leaves Query ────────────────────────────────────────

export const employeeLeavesQuery = z.object({
  query: z.object({
    status: LeaveRequestStatus.optional(),
    year: z.coerce.number().int().optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
});

// ─── Employee Documents Query ─────────────────────────────────────

export const employeeDocumentsQuery = z.object({
  query: z.object({
    type: DocumentType.optional(),
  }),
});

// ─── Direct Reports Query ─────────────────────────────────────────

export const directReportsQuery = z.object({
  query: z.object({
    depth: z.coerce.number().int().min(1).max(5).default(1).optional(),
  }),
});
