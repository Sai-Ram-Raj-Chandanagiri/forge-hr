import type { PrismaClient, Prisma } from '@prisma/client';
import type { ActivityLogService } from './activity-log.service.js';
import { calculateMeta, buildPrismaArgs } from '../utils/pagination.js';
import { NotFoundError } from '../errors/index.js';

interface OnboardingTask {
  title: string;
  description?: string;
  dueOffset?: number;
  [key: string]: unknown;
}

interface OnboardingTaskProgress extends OnboardingTask {
  completedAt: string | null;
  completedById: string | null;
  notes: string | null;
}

export class OnboardingService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly activityLog: ActivityLogService,
  ) {}

  async createTemplate(data: {
    name: string;
    description?: string;
    positionId?: string;
    departmentId?: string;
    tasks: OnboardingTask[];
  }) {
    return this.prisma.onboardingTemplate.create({
      data: {
        name: data.name,
        description: data.description,
        positionId: data.positionId,
        departmentId: data.departmentId,
        tasks: data.tasks as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async findAllTemplates(filters: {
    departmentId?: string;
    positionId?: string;
    isActive?: boolean;
    page: number;
    pageSize: number;
  }) {
    const where: Prisma.OnboardingTemplateWhereInput = {};

    if (filters.departmentId) {
      where.departmentId = filters.departmentId;
    }
    if (filters.positionId) {
      where.positionId = filters.positionId;
    }
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    const { skip, take } = buildPrismaArgs({
      page: filters.page,
      pageSize: filters.pageSize,
    });

    const [templates, total] = await Promise.all([
      this.prisma.onboardingTemplate.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          position: { select: { id: true, title: true } },
          department: { select: { id: true, name: true } },
        },
      }),
      this.prisma.onboardingTemplate.count({ where }),
    ]);

    return {
      data: templates,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async findTemplateById(id: string) {
    const template = await this.prisma.onboardingTemplate.findUnique({
      where: { id },
      include: {
        position: { select: { id: true, title: true } },
        department: { select: { id: true, name: true } },
      },
    });

    if (!template) {
      throw new NotFoundError('Onboarding template not found');
    }

    return template;
  }

  async updateTemplate(
    id: string,
    data: {
      name?: string;
      description?: string;
      positionId?: string;
      departmentId?: string;
      tasks?: OnboardingTask[];
      isActive?: boolean;
    },
  ) {
    const existing = await this.prisma.onboardingTemplate.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError('Onboarding template not found');
    }

    const updateData: Prisma.OnboardingTemplateUpdateInput = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.positionId !== undefined) updateData.position = { connect: { id: data.positionId } };
    if (data.departmentId !== undefined) updateData.department = { connect: { id: data.departmentId } };
    if (data.tasks !== undefined) updateData.tasks = data.tasks as unknown as Prisma.InputJsonValue;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    return this.prisma.onboardingTemplate.update({
      where: { id },
      data: updateData,
      include: {
        position: { select: { id: true, title: true } },
        department: { select: { id: true, name: true } },
      },
    });
  }

  async deactivateTemplate(id: string) {
    const existing = await this.prisma.onboardingTemplate.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError('Onboarding template not found');
    }

    return this.prisma.onboardingTemplate.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async assign(employeeId: string, templateId: string, performedById: string) {
    const template = await this.prisma.onboardingTemplate.findUnique({
      where: { id: templateId },
    });

    if (!template) {
      throw new NotFoundError('Onboarding template not found');
    }

    const templateTasks = template.tasks as unknown as OnboardingTask[];

    const progressTasks: OnboardingTaskProgress[] = templateTasks.map((task) => ({
      ...task,
      completedAt: null,
      completedById: null,
      notes: null,
    }));

    const progress = await this.prisma.onboardingProgress.create({
      data: {
        employeeId,
        templateId,
        status: 'IN_PROGRESS',
        startedAt: new Date(),
        tasks: progressTasks as unknown as Prisma.InputJsonValue,
      },
      include: {
        template: { select: { id: true, name: true } },
        employee: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await this.activityLog.log({
      entityType: 'OnboardingProgress',
      entityId: progress.id,
      action: 'ONBOARDING_ASSIGNED',
      changes: { employeeId, templateId } as unknown as Prisma.InputJsonValue,
      performedById,
    });

    return progress;
  }

  async getProgress(employeeId: string) {
    const records = await this.prisma.onboardingProgress.findMany({
      where: { employeeId },
      include: {
        template: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return records.map((record) => {
      const tasks = record.tasks as unknown as OnboardingTaskProgress[];
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter((t) => t.completedAt !== null).length;
      const completionPercentage =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      return {
        ...record,
        completedTasks,
        totalTasks,
        completionPercentage,
      };
    });
  }

  async updateTask(
    progressId: string,
    taskIndex: number,
    data: { completed: boolean; notes?: string },
    performedById: string,
  ) {
    const progress = await this.prisma.onboardingProgress.findUnique({
      where: { id: progressId },
    });

    if (!progress) {
      throw new NotFoundError('Onboarding progress not found');
    }

    const tasks = progress.tasks as unknown as OnboardingTaskProgress[];

    if (taskIndex < 0 || taskIndex >= tasks.length) {
      throw new NotFoundError(
        `Task index ${taskIndex} is out of range (0-${tasks.length - 1})`,
      );
    }

    const task = tasks[taskIndex]!;

    if (data.completed) {
      task.completedAt = new Date().toISOString();
      task.completedById = performedById;
      task.notes = data.notes ?? task.notes;
    } else {
      task.completedAt = null;
      task.completedById = null;
      task.notes = null;
    }

    tasks[taskIndex] = task;

    const allCompleted = tasks.every((t) => t.completedAt !== null);

    const updateData: Prisma.OnboardingProgressUpdateInput = {
      tasks: tasks as unknown as Prisma.InputJsonValue,
    };

    if (allCompleted) {
      updateData.status = 'COMPLETED';
      updateData.completedAt = new Date();
    } else {
      updateData.status = 'IN_PROGRESS';
      updateData.completedAt = null;
    }

    const updated = await this.prisma.onboardingProgress.update({
      where: { id: progressId },
      data: updateData,
      include: {
        template: { select: { id: true, name: true } },
        employee: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await this.activityLog.log({
      entityType: 'OnboardingProgress',
      entityId: progressId,
      action: data.completed ? 'ONBOARDING_TASK_COMPLETED' : 'ONBOARDING_TASK_UNCOMPLETED',
      changes: { taskIndex, completed: data.completed, notes: data.notes } as unknown as Prisma.InputJsonValue,
      performedById,
    });

    return updated;
  }
}
