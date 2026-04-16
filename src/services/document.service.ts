import type { PrismaClient, Prisma } from '@prisma/client';
import { NotFoundError } from '../errors/index.js';

export class DocumentService {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: {
    employeeId: string;
    name: string;
    type: 'RESUME' | 'ID_PROOF' | 'CONTRACT' | 'CERTIFICATE' | 'OTHER';
    fileUrl: string;
    uploadedById: string;
  }) {
    return this.prisma.document.create({
      data: {
        employeeId: data.employeeId,
        name: data.name,
        type: data.type,
        fileUrl: data.fileUrl,
        uploadedById: data.uploadedById,
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true } },
        uploadedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async findByEmployee(
    employeeId: string,
    typeFilter?: 'RESUME' | 'ID_PROOF' | 'CONTRACT' | 'CERTIFICATE' | 'OTHER',
  ) {
    const where: Prisma.DocumentWhereInput = { employeeId };

    if (typeFilter) {
      where.type = typeFilter;
    }

    return this.prisma.document.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        uploadedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async findById(id: string) {
    const document = await this.prisma.document.findUnique({
      where: { id },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true } },
        uploadedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!document) {
      throw new NotFoundError('Document not found');
    }

    return document;
  }

  async delete(id: string) {
    const existing = await this.prisma.document.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError('Document not found');
    }

    return this.prisma.document.delete({
      where: { id },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true } },
        uploadedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }
}
