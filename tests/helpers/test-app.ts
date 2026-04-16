import express, { type Express } from 'express';
import jwt from 'jsonwebtoken';
import { createRoutes } from '../../src/routes/index.js';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { requestIdMiddleware } from '../../src/middleware/request-id.js';
import { config } from '../../src/config/index.js';
import type { MockPrismaClient } from './mock-prisma.js';

/**
 * Build a minimal express app suitable for integration tests. Skips helmet,
 * CORS, rate limiting, and the static SPA fallback so tests stay focused on
 * the request → router → service → response pipeline.
 */
export function buildTestApp(prisma: MockPrismaClient): Express {
  const app = express();
  app.use(express.json());
  app.use(requestIdMiddleware);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.use('/api/v1', createRoutes(prisma as any));

  app.use(errorHandler);
  return app;
}

/**
 * Generate a valid JWT for use as Authorization: Bearer <token>.
 */
export function makeAuthToken(
  payload: { sub: string; role?: string; email?: string } = { sub: 'test-user' },
): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '1h' });
}

export function authHeader(payload?: { sub: string; role?: string; email?: string }) {
  return { Authorization: `Bearer ${makeAuthToken(payload)}` };
}
