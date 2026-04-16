import { z } from 'zod';

// ─── Enum values (match Prisma casing exactly) ────────────────────

const ShiftStatus = z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']);
const ShiftAssignmentStatus = z.enum(['ASSIGNED', 'CONFIRMED', 'DECLINED', 'NO_SHOW', 'COMPLETED']);

// ─── Create Shift ─────────────────────────────────────────────────

export const createShiftSchema = z.object({
  body: z
    .object({
      name: z.string().min(1).max(100),
      date: z.string().datetime({ offset: true }),
      startTime: z.string().datetime({ offset: true }),
      endTime: z.string().datetime({ offset: true }),
      departmentId: z.string().uuid().optional(),
      capacity: z.number().int().min(1).optional(),
      notes: z.string().optional(),
    })
    .refine(
      (data) => new Date(data.endTime).getTime() > new Date(data.startTime).getTime(),
      {
        message: 'endTime must be after startTime',
        path: ['endTime'],
      },
    ),
});

// ─── Update Shift ─────────────────────────────────────────────────

export const updateShiftSchema = z.object({
  body: z
    .object({
      name: z.string().min(1).max(100).optional(),
      date: z.string().datetime({ offset: true }).optional(),
      startTime: z.string().datetime({ offset: true }).optional(),
      endTime: z.string().datetime({ offset: true }).optional(),
      departmentId: z.string().uuid().nullable().optional(),
      capacity: z.number().int().min(1).optional(),
      notes: z.string().nullable().optional(),
      status: ShiftStatus.optional(),
    })
    .refine(
      (data) => {
        if (data.startTime && data.endTime) {
          return new Date(data.endTime).getTime() > new Date(data.startTime).getTime();
        }
        return true;
      },
      {
        message: 'endTime must be after startTime',
        path: ['endTime'],
      },
    ),
});

// ─── List Shifts ──────────────────────────────────────────────────

export const listShiftsSchema = z.object({
  query: z.object({
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
    departmentId: z.string().uuid().optional(),
    employeeId: z.string().uuid().optional(),
    status: ShiftStatus.optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
});

// ─── Assign Shift ─────────────────────────────────────────────────

export const assignShiftSchema = z.object({
  body: z.object({
    employeeId: z.string().uuid(),
  }),
});

// ─── Update Assignment ────────────────────────────────────────────

export const updateAssignmentSchema = z.object({
  body: z.object({
    status: ShiftAssignmentStatus,
  }),
});

// ─── Shift Calendar ───────────────────────────────────────────────

export const shiftCalendarSchema = z.object({
  query: z.object({
    start: z.string().datetime({ offset: true }),
    end: z.string().datetime({ offset: true }),
    departmentId: z.string().uuid().optional(),
    view: z.enum(['week', 'month']).optional(),
  }),
});
