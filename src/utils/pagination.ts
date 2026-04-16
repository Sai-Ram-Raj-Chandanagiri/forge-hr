import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../config/constants.js';
import type { PaginationParams, PaginationMeta } from '../types/index.js';

export function parsePagination(query: Record<string, unknown>): PaginationParams {
  const rawPage = Number(query.page);
  const rawPageSize = Number(query.pageSize);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1
      ? Math.min(Math.floor(rawPageSize), MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;

  const sortBy = typeof query.sortBy === 'string' ? query.sortBy : undefined;
  const sortOrder =
    typeof query.sortOrder === 'string' && (query.sortOrder === 'asc' || query.sortOrder === 'desc')
      ? query.sortOrder
      : undefined;

  return { page, pageSize, sortBy, sortOrder };
}

export function calculateMeta(
  total: number,
  page: number,
  pageSize: number,
): PaginationMeta {
  return {
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

export function buildPrismaArgs(pagination: PaginationParams): {
  skip: number;
  take: number;
  orderBy?: Record<string, 'asc' | 'desc'>;
} {
  const skip = (pagination.page - 1) * pagination.pageSize;
  const take = pagination.pageSize;

  if (pagination.sortBy) {
    return {
      skip,
      take,
      orderBy: { [pagination.sortBy]: pagination.sortOrder || 'asc' },
    };
  }

  return { skip, take };
}
