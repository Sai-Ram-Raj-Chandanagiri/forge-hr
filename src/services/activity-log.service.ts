import type { PrismaClient, Prisma } from '@prisma/client';
import { calculateMeta } from '../utils/pagination.js';

export class ActivityLogService {
  constructor(private readonly prisma: PrismaClient) {}

  async log(data: {
    entityType: string;
    entityId: string;
    action: string;
    changes?: Prisma.InputJsonValue;
    performedById: string;
  }) {
    return this.prisma.activityLog.create({
      data: {
        entityType: data.entityType,
        entityId: data.entityId,
        action: data.action,
        changes: data.changes ?? undefined,
        performedById: data.performedById,
      },
    });
  }

  async getByEntity(
    entityType: string,
    entityId: string,
    page = 1,
    pageSize = 20,
  ) {
    const where = { entityType, entityId };

    const [logs, total] = await Promise.all([
      this.prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.activityLog.count({ where }),
    ]);

    return {
      data: logs,
      meta: calculateMeta(total, page, pageSize),
    };
  }

  async getRecent(limit = 10) {
    return this.prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
