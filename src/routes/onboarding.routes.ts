import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createTemplateSchema,
  updateTemplateSchema,
  listTemplatesSchema,
  assignOnboardingSchema,
  updateTaskSchema,
} from '../validators/onboarding.validator.js';
import { uuidParam } from '../validators/common.validator.js';
import { OnboardingService } from '../services/onboarding.service.js';
import { ActivityLogService } from '../services/activity-log.service.js';

export function createOnboardingRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const activityLogService = new ActivityLogService(prisma);
  const onboardingService = new OnboardingService(prisma, activityLogService);

  // ─── Templates ─────────────────────────────────────────────────────

  // POST /templates — create template
  router.post(
    '/templates',
    authMiddleware,
    validate(createTemplateSchema),
    async (req, res, next) => {
      try {
        const template = await onboardingService.createTemplate(req.body);
        res.status(201).json({ success: true, data: template });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /templates — list templates
  router.get(
    '/templates',
    authMiddleware,
    validate(listTemplatesSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await onboardingService.findAllTemplates({
          departmentId: query.departmentId,
          positionId: query.positionId,
          isActive: query.isActive,
          page: query.page ?? 1,
          pageSize: query.pageSize ?? 20,
        });
        res.json({ success: true, data: result.data, meta: result.meta });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /templates/:id — template detail
  router.get(
    '/templates/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        const template = await onboardingService.findTemplateById(
          req.params.id as string,
        );
        res.json({ success: true, data: template });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /templates/:id — update template
  router.put(
    '/templates/:id',
    authMiddleware,
    validate(uuidParam.merge(updateTemplateSchema)),
    async (req, res, next) => {
      try {
        const template = await onboardingService.updateTemplate(
          req.params.id as string,
          req.body,
        );
        res.json({ success: true, data: template });
      } catch (err) {
        next(err);
      }
    },
  );

  // DELETE /templates/:id — deactivate template
  router.delete(
    '/templates/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        await onboardingService.deactivateTemplate(req.params.id as string);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  // ─── Assignment & Progress ─────────────────────────────────────────

  // POST /assign — assign onboarding to employee
  router.post(
    '/assign',
    authMiddleware,
    validate(assignOnboardingSchema),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const progress = await onboardingService.assign(
          body.employeeId,
          body.templateId,
          req.user!.sub,
        );
        res.status(201).json({ success: true, data: progress });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:employeeId — get employee onboarding progress
  router.get(
    '/:employeeId',
    authMiddleware,
    async (req, res, next) => {
      try {
        const progress = await onboardingService.getProgress(
          req.params.employeeId as string,
        );
        res.json({ success: true, data: progress });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id/task/:taskIndex — update onboarding task
  router.put(
    '/:id/task/:taskIndex',
    authMiddleware,
    validate(updateTaskSchema),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const updated = await onboardingService.updateTask(
          req.params.id as string,
          parseInt(req.params.taskIndex as string, 10),
          { completed: body.completed, notes: body.notes },
          req.user!.sub,
        );
        res.json({ success: true, data: updated });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
