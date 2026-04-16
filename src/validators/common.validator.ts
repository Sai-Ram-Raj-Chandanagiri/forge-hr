import { z } from 'zod';

// ─── Shared Schemas ───────────────────────────────────────────────

/**
 * Validates a single UUID path parameter named `id`.
 */
export const uuidParam = z.object({
  params: z.object({
    id: z.string().uuid('Invalid UUID format'),
  }),
});

/**
 * Standard pagination + search query parameters.
 * All fields are optional; page and pageSize are coerced from query strings.
 */
export const paginationQuery = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.string().optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    search: z.string().optional(),
  }).partial(),
});

/**
 * Date range filter for queries accepting startDate / endDate as ISO strings.
 */
export const dateRangeQuery = z.object({
  query: z.object({
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
  }),
});
