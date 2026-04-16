import { z } from 'zod';

// ─── Enum values (match Prisma casing exactly) ────────────────────

const AttendanceStatus = z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'HOLIDAY', 'WEEKEND']);

// ─── Check In ─────────────────────────────────────────────────────

export const checkInSchema = z.object({
  body: z.object({
    employeeId: z.string().uuid(),
    notes: z.string().optional(),
  }),
});

// ─── Check Out ────────────────────────────────────────────────────

export const checkOutSchema = z.object({
  body: z.object({
    employeeId: z.string().uuid(),
    notes: z.string().optional(),
  }),
});

// ─── List Attendance ──────────────────────────────────────────────

export const listAttendanceSchema = z.object({
  query: z.object({
    employeeId: z.string().uuid().optional(),
    departmentId: z.string().uuid().optional(),
    date: z.string().datetime({ offset: true }).optional(),
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
    status: AttendanceStatus.optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
});

// ─── Update Attendance ────────────────────────────────────────────

export const updateAttendanceSchema = z.object({
  body: z.object({
    checkIn: z.string().datetime({ offset: true }).optional(),
    checkOut: z.string().datetime({ offset: true }).optional(),
    status: AttendanceStatus.optional(),
    notes: z.string().nullable().optional(),
  }),
});

// ─── Attendance Summary ───────────────────────────────────────────

export const attendanceSummarySchema = z.object({
  query: z.object({
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format'),
    departmentId: z.string().uuid().optional(),
    employeeId: z.string().uuid().optional(),
  }),
});

// ─── Attendance Today ─────────────────────────────────────────────

export const attendanceTodaySchema = z.object({
  query: z.object({
    departmentId: z.string().uuid().optional(),
  }),
});
