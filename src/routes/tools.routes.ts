/**
 * /api/v1/tools/:skillId — single-entry dispatcher for agent tool calls.
 *
 * Accepts a JSON body matching the skill's inputSchema. Validates with
 * the registered Zod schema, then forwards to the handler. The handler
 * uses the same services as the rest of the module — no new business
 * logic is introduced here.
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import type { PrismaClient } from '@prisma/client';
import { ZodError } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { createSkillRegistry, type SkillRegistry } from '../lib/skill-registry.js';
import { NotFoundError, UnauthorizedError, ValidationError } from '../errors/index.js';

export function createToolsRoutes(
  prisma: PrismaClient,
  registry?: SkillRegistry,
): Router {
  const router = Router();
  const { SKILL_BY_ID } = registry ?? createSkillRegistry(prisma);

  router.use(authMiddleware);

  router.post('/:skillId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawSkillId = req.params.skillId;
      const skillId = Array.isArray(rawSkillId) ? rawSkillId[0] : rawSkillId;
      const skill = skillId ? SKILL_BY_ID.get(skillId) : undefined;
      if (!skill) {
        throw new NotFoundError(`Skill not found: ${skillId ?? ''}`);
      }
      if (!req.user) {
        throw new UnauthorizedError('Authentication required for tool calls');
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = skill.validator.parse(req.body ?? {}) as Record<string, unknown>;
      } catch (err) {
        if (err instanceof ZodError) {
          throw new ValidationError('Invalid tool arguments', { issues: err.issues });
        }
        throw err;
      }

      const data = await skill.handler({
        user: {
          sub: req.user.sub,
          email: req.user.email,
          role: req.user.role,
          orgId: req.user.orgId,
        },
        args: parsed,
      });

      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
