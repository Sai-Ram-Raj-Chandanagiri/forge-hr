import { z } from 'zod';

// ─── Enum values (match Prisma casing exactly) ────────────────────

const SkillProficiency = z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT']);

// ─── Create Skill ─────────────────────────────────────────────────

export const createSkillSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100),
    category: z.string().optional(),
    description: z.string().optional(),
  }),
});

// ─── Update Skill ─────────────────────────────────────────────────

export const updateSkillSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    category: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
  }),
});

// ─── List Skills ──────────────────────────────────────────────────

export const listSkillsSchema = z.object({
  query: z.object({
    category: z.string().optional(),
    search: z.string().optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(20).optional(),
  }),
});

// ─── Add Employee Skill ───────────────────────────────────────────

export const addEmployeeSkillSchema = z.object({
  body: z.object({
    skillId: z.string().uuid(),
    proficiency: SkillProficiency,
    certifiedDate: z.string().datetime({ offset: true }).optional(),
    expiryDate: z.string().datetime({ offset: true }).optional(),
    certificateUrl: z.string().url().optional(),
  }),
});

// ─── Update Employee Skill ────────────────────────────────────────

export const updateEmployeeSkillSchema = z.object({
  body: z.object({
    proficiency: SkillProficiency.optional(),
    certifiedDate: z.string().datetime({ offset: true }).nullable().optional(),
    expiryDate: z.string().datetime({ offset: true }).nullable().optional(),
    certificateUrl: z.string().url().nullable().optional(),
  }),
});
