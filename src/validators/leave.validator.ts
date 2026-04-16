import { z } from 'zod';

// ─── Enum values (match Prisma casing exactly) ────────────────────

const LeaveRequestStatus = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']);

// ─── Create Leave Request ─────────────────────────────────────────

export const createLeaveRequestSchema = z.object({
  body: z
    .object({
      employeeId: z.string().uuid(),
      leaveTypeId: z.string().uuid(),
      startDate: z.string().datetime({ offset: true }),
      endDate: z.string().datetime({ offset: true }),
      reason: z.string().optional(),
    })
    .refine(
      (data) => new Date(data.endDate).getTime() >= new Date(data.startDate).getTime(),
      {
        message: 'endDate must be on or after startDate',
        path: ['endDate'],
      },
    ),
});

// ─── List Leave Requests ──────────────────────────────────────────

export const listLeaveRequestsSchema = z.object({
  query: z.object({
    employeeId: z.string().uuid().optional(),
    leaveTypeId: z.string().uuid().optional(),
    status: LeaveRequestStatus.optional(),
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
    sortBy: z.string().optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
});

// ─── Review Leave Request ─────────────────────────────────────────

export const reviewLeaveSchema = z.object({
  body: z.object({
    reviewNotes: z.string().optional(),
  }),
});

// ─── Leave Balances ───────────────────────────────────────────────

export const leaveBalancesSchema = z.object({
  query: z.object({
    employeeId: z.string().uuid(),
    year: z.coerce.number().int().optional(),
  }),
});

// ─── Create Leave Type ────────────────────────────────────────────

export const createLeaveTypeSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100),
    code: z.string().min(1).max(20),
    description: z.string().optional(),
    defaultDays: z.number().int().min(0),
    isPaid: z.boolean(),
    color: z
      .string()
      .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Must be a valid hex color')
      .optional(),
  }),
});

// ─── Update Leave Type ────────────────────────────────────────────

export const updateLeaveTypeSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    code: z.string().min(1).max(20).optional(),
    description: z.string().nullable().optional(),
    defaultDays: z.number().int().min(0).optional(),
    isPaid: z.boolean().optional(),
    isActive: z.boolean().optional(),
    color: z
      .string()
      .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Must be a valid hex color')
      .nullable()
      .optional(),
  }),
});
