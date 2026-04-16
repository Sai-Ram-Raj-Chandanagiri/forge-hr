import type { PrismaClient, Prisma } from '@prisma/client';
import { calculateMeta, buildPrismaArgs } from '../utils/pagination.js';
import { NotFoundError, ConflictError } from '../errors/index.js';

export class SkillService {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: { name: string; category?: string; description?: string }) {
    return this.prisma.skill.create({
      data: {
        name: data.name,
        category: data.category,
        description: data.description,
      },
    });
  }

  async findAll(filters: {
    category?: string;
    search?: string;
    page: number;
    pageSize: number;
  }) {
    const where: Prisma.SkillWhereInput = {};

    if (filters.category) {
      where.category = filters.category;
    }

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const { skip, take } = buildPrismaArgs({
      page: filters.page,
      pageSize: filters.pageSize,
    });

    const [skills, total] = await Promise.all([
      this.prisma.skill.findMany({
        where,
        skip,
        take,
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: { employeeSkills: true },
          },
        },
      }),
      this.prisma.skill.count({ where }),
    ]);

    const data = skills.map((skill) => ({
      ...skill,
      employeeCount: skill._count.employeeSkills,
    }));

    return {
      data,
      meta: calculateMeta(total, filters.page, filters.pageSize),
    };
  }

  async findById(id: string) {
    const skill = await this.prisma.skill.findUnique({
      where: { id },
      include: {
        employeeSkills: {
          select: { proficiency: true },
        },
      },
    });

    if (!skill) {
      throw new NotFoundError('Skill not found');
    }

    const proficiencyDistribution: Record<string, number> = {
      BEGINNER: 0,
      INTERMEDIATE: 0,
      ADVANCED: 0,
      EXPERT: 0,
    };

    for (const es of skill.employeeSkills) {
      const key = es.proficiency;
      proficiencyDistribution[key] = (proficiencyDistribution[key] || 0) + 1;
    }

    const { employeeSkills: _employeeSkills, ...skillData } = skill;
    void _employeeSkills;

    return {
      ...skillData,
      totalEmployees: skill.employeeSkills.length,
      proficiencyDistribution,
    };
  }

  async update(
    id: string,
    data: { name?: string; category?: string; description?: string },
  ) {
    const existing = await this.prisma.skill.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundError('Skill not found');
    }

    return this.prisma.skill.update({
      where: { id },
      data,
    });
  }

  async delete(id: string) {
    const existing = await this.prisma.skill.findUnique({
      where: { id },
      include: { _count: { select: { employeeSkills: true } } },
    });

    if (!existing) {
      throw new NotFoundError('Skill not found');
    }

    if (existing._count.employeeSkills > 0) {
      throw new ConflictError(
        `Cannot delete skill: ${existing._count.employeeSkills} employee(s) have this skill assigned`,
      );
    }

    return this.prisma.skill.delete({ where: { id } });
  }

  async addToEmployee(
    employeeId: string,
    data: {
      skillId: string;
      proficiency: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
      certifiedDate?: Date;
      expiryDate?: Date;
      certificateUrl?: string;
    },
  ) {
    const [employee, skill] = await Promise.all([
      this.prisma.employee.findUnique({ where: { id: employeeId } }),
      this.prisma.skill.findUnique({ where: { id: data.skillId } }),
    ]);

    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    if (!skill) {
      throw new NotFoundError('Skill not found');
    }

    const existing = await this.prisma.employeeSkill.findUnique({
      where: {
        employeeId_skillId: { employeeId, skillId: data.skillId },
      },
    });

    if (existing) {
      throw new ConflictError('Employee already has this skill assigned');
    }

    return this.prisma.employeeSkill.create({
      data: {
        employeeId,
        skillId: data.skillId,
        proficiency: data.proficiency,
        certifiedDate: data.certifiedDate,
        expiryDate: data.expiryDate,
        certificateUrl: data.certificateUrl,
      },
      include: {
        skill: true,
        employee: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async updateEmployeeSkill(
    id: string,
    data: {
      proficiency?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
      certifiedDate?: Date;
      expiryDate?: Date;
      certificateUrl?: string;
    },
  ) {
    const existing = await this.prisma.employeeSkill.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError('Employee skill record not found');
    }

    return this.prisma.employeeSkill.update({
      where: { id },
      data,
      include: {
        skill: true,
        employee: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async removeFromEmployee(id: string) {
    const existing = await this.prisma.employeeSkill.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError('Employee skill record not found');
    }

    return this.prisma.employeeSkill.delete({ where: { id } });
  }
}
