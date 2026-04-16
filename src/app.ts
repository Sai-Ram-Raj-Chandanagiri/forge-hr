import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { PrismaClient } from '@prisma/client';
import { config } from './config/index.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { loggerMiddleware } from './middleware/logger.js';
import { errorHandler } from './middleware/error-handler.js';
import { createRoutes } from './routes/index.js';
import { createSkillRegistry } from './lib/skill-registry.js';

export const prisma = new PrismaClient();
export const app = express();

// Agent skill registry — single source of truth for /api/v1/info and /api/v1/tools
const skillRegistry = createSkillRegistry(prisma);

// Security headers
app.use(helmet({ contentSecurityPolicy: false }));

// CORS
app.use(cors({ origin: config.allowedOrigins, credentials: true }));

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request ID
app.use(requestIdMiddleware);

// Request logging
app.use(loggerMiddleware);

// Rate limiter for API routes
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMIT', message: 'Too many requests, please try again later' },
  },
});
app.use('/api/v1/', apiLimiter);

// Health check (public, no auth, no rate limit)
app.get('/health', async (_req, res) => {
  let database = 'connected';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = 'disconnected';
  }
  res.json({
    status: 'ok',
    version: '1.0.0',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database,
  });
});

// A2A agent card (public, no auth)
app.get('/api/v1/info', (_req, res) => {
  res.json({
    name: 'forge-hr',
    version: '1.0.0',
    description:
      'HR & Volunteer Management — employee profiles, attendance, leave management, shift scheduling, onboarding, and workforce reporting',
    url: `http://localhost:${config.port}`,
    skills: skillRegistry.getSkillCardEntries(),
    authentication: { type: 'bearer', required: true },
  });
});

// API routes
const apiRoutes = createRoutes(prisma, skillRegistry);
app.use('/api/v1', apiRoutes);

// Static files & SPA fallback
const publicDir = path.join(__dirname, '../public');
const indexHtml = path.join(publicDir, 'index.html');

if (fs.existsSync(indexHtml)) {
  app.use(express.static(publicDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path === '/health') {
      next();
      return;
    }
    res.sendFile(indexHtml);
  });
}

// 404 handler for unmatched API routes
app.use('/api/', (_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Route not found' },
  });
});

// Error handler (must be last)
app.use(errorHandler);
