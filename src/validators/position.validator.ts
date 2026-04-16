import { z } from 'zod';

// ─── Create Position ──────────────────────────────────────────────

export const createPositionSchema = z.object({
  body: z
    .object({
      title: z.string().min(1).max(150),
      departmentId: z.string().uuid(),
      description: z.string().optional(),
      level: z.number().int().min(1).max(10).default(1),
      minSalary: z.number().positive().optional(),
      maxSalary: z.number().positive().optional(),
    })
    .refine(
      (data) => {
        if (data.minSalary != null && data.maxSalary != null) {
          return data.maxSalary >= data.minSalary;
        }
        return true;
      },
      {
        message: 'maxSalary must be greater than or equal to minSalary',
        path: ['maxSalary'],
      },
    ),
});

// ─── Update Position ──────────────────────────────────────────────

export const updatePositionSchema = z.object({
  body: z
    .object({
      title: z.string().min(1).max(150).optional(),
      departmentId: z.string().uuid().optional(),
      description: z.string().nullable().optional(),
      level: z.number().int().min(1).max(10).optional(),
      minSalary: z.number().positive().nullable().optional(),
      maxSalary: z.number().positive().nullable().optional(),
      isActive: z.boolean().optional(),
    })
    .refine(
      (data) => {
        if (data.minSalary != null && data.maxSalary != null) {
          return data.maxSalary >= data.minSalary;
        }
        return true;
      },
      {
        message: 'maxSalary must be greater than or equal to minSalary',
        path: ['maxSalary'],
      },
    ),
});

// ─── List Positions ───────────────────────────────────────────────

export const listPositionsSchema = z.object({
  query: z.object({
    departmentId: z.string().uuid().optional(),
    isActive: z
      .string()
      .transform((val) => val === 'true')
      .optional(),
    search: z.string().optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
});
