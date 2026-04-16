import { z } from 'zod';

// ─── Headcount Report ─────────────────────────────────────────────

export const headcountReportSchema = z.object({
  query: z.object({
    departmentId: z.string().uuid().optional(),
    asOfDate: z.string().datetime({ offset: true }).optional(),
  }),
});

// ─── Attendance Rate Report ───────────────────────────────────────

export const attendanceRateSchema = z.object({
  query: z.object({
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
    departmentId: z.string().uuid().optional(),
    groupBy: z.enum(['day', 'week', 'month']).optional(),
  }),
});

// ─── Leave Summary Report ─────────────────────────────────────────

export const leaveSummarySchema = z.object({
  query: z.object({
    year: z.coerce.number().int().optional(),
    departmentId: z.string().uuid().optional(),
    leaveTypeId: z.string().uuid().optional(),
  }),
});

// ─── Turnover Report ──────────────────────────────────────────────

export const turnoverReportSchema = z.object({
  query: z.object({
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
    departmentId: z.string().uuid().optional(),
  }),
});

// ─── Skills Matrix Report ─────────────────────────────────────────

export const skillsMatrixSchema = z.object({
  query: z.object({
    departmentId: z.string().uuid().optional(),
    category: z.string().optional(),
  }),
});
