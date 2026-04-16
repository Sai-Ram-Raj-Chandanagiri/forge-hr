import { vi, type Mock } from 'vitest';

/**
 * A minimal mocked Prisma client. Each model exposes the most common methods
 * as vitest mocks so individual tests can stub their return values via
 * `mockResolvedValue`, `mockResolvedValueOnce`, etc.
 */
export interface MockPrismaModel {
  findUnique: Mock;
  findFirst: Mock;
  findMany: Mock;
  create: Mock;
  createMany: Mock;
  update: Mock;
  updateMany: Mock;
  delete: Mock;
  deleteMany: Mock;
  count: Mock;
  groupBy: Mock;
  upsert: Mock;
  aggregate: Mock;
}

function makeModel(): MockPrismaModel {
  return {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    createMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
    count: vi.fn(),
    groupBy: vi.fn(),
    upsert: vi.fn(),
    aggregate: vi.fn(),
  };
}

export interface MockPrismaClient {
  employee: MockPrismaModel;
  department: MockPrismaModel;
  position: MockPrismaModel;
  shift: MockPrismaModel;
  shiftAssignment: MockPrismaModel;
  attendance: MockPrismaModel;
  leaveType: MockPrismaModel;
  leaveBalance: MockPrismaModel;
  leaveRequest: MockPrismaModel;
  onboardingTemplate: MockPrismaModel;
  onboardingProgress: MockPrismaModel;
  skill: MockPrismaModel;
  employeeSkill: MockPrismaModel;
  document: MockPrismaModel;
  activityLog: MockPrismaModel;
  $transaction: Mock;
  $queryRaw: Mock;
  $disconnect: Mock;
  $connect: Mock;
}

/**
 * Build a brand-new mocked Prisma client. The `$transaction` mock automatically
 * forwards a callback-style transaction call back into the mocked client so
 * services that wrap operations in `prisma.$transaction(async (tx) => ...)`
 * still see the same mocked models.
 */
export function createMockPrismaClient(): MockPrismaClient {
  const client: MockPrismaClient = {
    employee: makeModel(),
    department: makeModel(),
    position: makeModel(),
    shift: makeModel(),
    shiftAssignment: makeModel(),
    attendance: makeModel(),
    leaveType: makeModel(),
    leaveBalance: makeModel(),
    leaveRequest: makeModel(),
    onboardingTemplate: makeModel(),
    onboardingProgress: makeModel(),
    skill: makeModel(),
    employeeSkill: makeModel(),
    document: makeModel(),
    activityLog: makeModel(),
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
    $connect: vi.fn(),
  };

  // Default $transaction implementation: if called with an array, resolve to
  // the array; if called with a callback, invoke the callback with the same
  // mock client (acting as the tx).
  client.$transaction.mockImplementation(async (arg: unknown) => {
    if (typeof arg === 'function') {
      return (arg as (tx: MockPrismaClient) => unknown)(client);
    }
    if (Array.isArray(arg)) {
      return Promise.all(arg);
    }
    return arg;
  });

  return client;
}
