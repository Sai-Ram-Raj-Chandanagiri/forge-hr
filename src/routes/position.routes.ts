import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createPositionSchema,
  updatePositionSchema,
  listPositionsSchema,
} from '../validators/position.validator.js';
import { uuidParam } from '../validators/common.validator.js';
import { PositionService } from '../services/position.service.js';

export function createPositionRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const positionService = new PositionService(prisma);

  // POST / — create position
  router.post(
    '/',
    authMiddleware,
    validate(createPositionSchema),
    async (req, res, next) => {
      try {
        const position = await positionService.create(req.body);
        res.status(201).json({ success: true, data: position });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET / — list positions
  router.get(
    '/',
    authMiddleware,
    validate(listPositionsSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await positionService.findAll({
          departmentId: query.departmentId,
          isActive: query.isActive,
          search: query.search,
          page: query.page ?? 1,
          pageSize: query.pageSize ?? 20,
          sortBy: query.sortBy,
          sortOrder: query.sortOrder,
        });
        res.json({ success: true, data: result.data, meta: result.meta });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id — position detail
  router.get(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        const position = await positionService.findById(req.params.id as string);
        res.json({ success: true, data: position });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id — update position
  router.put(
    '/:id',
    authMiddleware,
    validate(uuidParam.merge(updatePositionSchema)),
    async (req, res, next) => {
      try {
        const position = await positionService.update(
          req.params.id as string,
          req.body,
        );
        res.json({ success: true, data: position });
      } catch (err) {
        next(err);
      }
    },
  );

  // DELETE /:id — deactivate position
  router.delete(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        await positionService.deactivate(req.params.id as string);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
