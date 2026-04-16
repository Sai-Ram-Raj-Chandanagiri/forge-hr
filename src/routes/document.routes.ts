import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uuidParam } from '../validators/common.validator.js';
import { DocumentService } from '../services/document.service.js';

export function createDocumentRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const documentService = new DocumentService(prisma);

  // DELETE /:id — delete document
  router.delete(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        await documentService.delete(req.params.id as string);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
