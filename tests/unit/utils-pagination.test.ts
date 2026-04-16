import { describe, it, expect } from 'vitest';
import {
  parsePagination,
  calculateMeta,
  buildPrismaArgs,
} from '../../src/utils/pagination.js';

describe('parsePagination', () => {
  it('returns defaults when query is empty', () => {
    const result = parsePagination({});
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
    expect(result.sortBy).toBeUndefined();
    expect(result.sortOrder).toBeUndefined();
  });

  it('parses valid page and pageSize', () => {
    const result = parsePagination({ page: '3', pageSize: '50' });
    expect(result.page).toBe(3);
    expect(result.pageSize).toBe(50);
  });

  it('clamps pageSize at MAX_PAGE_SIZE (100)', () => {
    const result = parsePagination({ pageSize: '500' });
    expect(result.pageSize).toBe(100);
  });

  it('falls back to defaults on invalid page', () => {
    const result = parsePagination({ page: 'abc', pageSize: '0' });
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
  });

  it('captures sortBy and sortOrder when present', () => {
    const result = parsePagination({ sortBy: 'name', sortOrder: 'desc' });
    expect(result.sortBy).toBe('name');
    expect(result.sortOrder).toBe('desc');
  });

  it('rejects invalid sortOrder values', () => {
    const result = parsePagination({ sortBy: 'name', sortOrder: 'sideways' });
    expect(result.sortOrder).toBeUndefined();
  });
});

describe('calculateMeta', () => {
  it('computes totalPages correctly', () => {
    const meta = calculateMeta(45, 1, 20);
    expect(meta.total).toBe(45);
    expect(meta.totalPages).toBe(3);
  });

  it('returns 1 page when total is 0', () => {
    const meta = calculateMeta(0, 1, 20);
    expect(meta.totalPages).toBe(1);
  });

  it('handles exact page boundaries', () => {
    const meta = calculateMeta(40, 2, 20);
    expect(meta.totalPages).toBe(2);
  });
});

describe('buildPrismaArgs', () => {
  it('computes skip and take from page/pageSize', () => {
    const args = buildPrismaArgs({ page: 3, pageSize: 25 });
    expect(args.skip).toBe(50);
    expect(args.take).toBe(25);
    expect(args.orderBy).toBeUndefined();
  });

  it('first page yields skip=0', () => {
    const args = buildPrismaArgs({ page: 1, pageSize: 20 });
    expect(args.skip).toBe(0);
    expect(args.take).toBe(20);
  });

  it('attaches orderBy when sortBy is provided', () => {
    const args = buildPrismaArgs({
      page: 1,
      pageSize: 20,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    expect(args.orderBy).toEqual({ createdAt: 'desc' });
  });

  it('defaults sortOrder to asc when only sortBy given', () => {
    const args = buildPrismaArgs({ page: 1, pageSize: 20, sortBy: 'name' });
    expect(args.orderBy).toEqual({ name: 'asc' });
  });
});
