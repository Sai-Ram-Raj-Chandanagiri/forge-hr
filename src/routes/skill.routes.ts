import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createSkillSchema,
  updateSkillSchema,
  listSkillsSchema,
  updateEmployeeSkillSchema,
} from '../validators/skill.validator.js';
import { uuidParam } from '../validators/common.validator.js';
import { SkillService } from '../services/skill.service.js';

export function createSkillRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const skillService = new SkillService(prisma);

  // POST / — create skill
  router.post(
    '/',
    authMiddleware,
    validate(createSkillSchema),
    async (req, res, next) => {
      try {
        const skill = await skillService.create(req.body);
        res.status(201).json({ success: true, data: skill });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET / — list skills
  router.get(
    '/',
    authMiddleware,
    validate(listSkillsSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await skillService.findAll({
          category: query.category,
          search: query.search,
          page: query.page ?? 1,
          pageSize: query.pageSize ?? 20,
        });
        res.json({ success: true, data: result.data, meta: result.meta });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id — skill detail
  router.get(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        const skill = await skillService.findById(req.params.id as string);
        res.json({ success: true, data: skill });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id — update skill
  router.put(
    '/:id',
    authMiddleware,
    validate(uuidParam.merge(updateSkillSchema)),
    async (req, res, next) => {
      try {
        const skill = await skillService.update(req.params.id as string, req.body);
        res.json({ success: true, data: skill });
      } catch (err) {
        next(err);
      }
    },
  );

  // DELETE /:id — delete skill
  router.delete(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        await skillService.delete(req.params.id as string);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  // ─── Employee Skill Routes ─────────────────────────────────────────

  // PUT /employee-skills/:id — update employee skill
  router.put(
    '/employee-skills/:id',
    authMiddleware,
    validate(uuidParam.merge(updateEmployeeSkillSchema)),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const employeeSkill = await skillService.updateEmployeeSkill(
          req.params.id as string,
          {
            proficiency: body.proficiency,
            certifiedDate: body.certifiedDate
              ? new Date(body.certifiedDate)
              : undefined,
            expiryDate: body.expiryDate
              ? new Date(body.expiryDate)
              : undefined,
            certificateUrl: body.certificateUrl,
          },
        );
        res.json({ success: true, data: employeeSkill });
      } catch (err) {
        next(err);
      }
    },
  );

  // DELETE /employee-skills/:id — remove employee skill
  router.delete(
    '/employee-skills/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        await skillService.removeFromEmployee(req.params.id as string);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
