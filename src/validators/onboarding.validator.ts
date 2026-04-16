import { z } from 'zod';

// ─── Task item within a template ──────────────────────────────────

const onboardingTaskItem = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  category: z.string().optional(),
  requiredBy: z.string().datetime({ offset: true }).optional(),
  assignedTo: z.string().optional(),
});

// ─── Create Onboarding Template ───────────────────────────────────

export const createTemplateSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(150),
    description: z.string().optional(),
    positionId: z.string().uuid().optional(),
    departmentId: z.string().uuid().optional(),
    tasks: z.array(onboardingTaskItem).min(1, 'At least one task is required'),
  }),
});

// ─── Update Onboarding Template ───────────────────────────────────

export const updateTemplateSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(150).optional(),
    description: z.string().nullable().optional(),
    positionId: z.string().uuid().nullable().optional(),
    departmentId: z.string().uuid().nullable().optional(),
    tasks: z.array(onboardingTaskItem).optional(),
    isActive: z.boolean().optional(),
  }),
});

// ─── List Onboarding Templates ────────────────────────────────────

export const listTemplatesSchema = z.object({
  query: z.object({
    departmentId: z.string().uuid().optional(),
    positionId: z.string().uuid().optional(),
    isActive: z
      .string()
      .transform((val) => val === 'true')
      .optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
});

// ─── Assign Onboarding to Employee ────────────────────────────────

export const assignOnboardingSchema = z.object({
  body: z.object({
    employeeId: z.string().uuid(),
    templateId: z.string().uuid(),
  }),
});

// ─── Update Onboarding Task ───────────────────────────────────────

export const updateTaskSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
    taskIndex: z.coerce.number().int().min(0),
  }),
  body: z.object({
    completed: z.boolean(),
    notes: z.string().optional(),
  }),
});
