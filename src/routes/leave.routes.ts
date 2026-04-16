import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createLeaveRequestSchema,
  listLeaveRequestsSchema,
  reviewLeaveSchema,
  leaveBalancesSchema,
  createLeaveTypeSchema,
  updateLeaveTypeSchema,
} from '../validators/leave.validator.js';
import { uuidParam } from '../validators/common.validator.js';
import { LeaveService } from '../services/leave.service.js';
import { ActivityLogService } from '../services/activity-log.service.js';

export function createLeaveRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const activityLogService = new ActivityLogService(prisma);
  const leaveService = new LeaveService(prisma, activityLogService);

  // ─── Leave Requests ────────────────────────────────────────────────

  // POST / — create leave request
  router.post(
    '/',
    authMiddleware,
    validate(createLeaveRequestSchema),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const request = await leaveService.createRequest(
          {
            employeeId: body.employeeId,
            leaveTypeId: body.leaveTypeId,
            startDate: new Date(body.startDate),
            endDate: new Date(body.endDate),
            reason: body.reason,
          },
          req.user!.sub,
        );
        res.status(201).json({ success: true, data: request });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET / — list leave requests
  router.get(
    '/',
    authMiddleware,
    validate(listLeaveRequestsSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await leaveService.findAll({
          employeeId: query.employeeId,
          leaveTypeId: query.leaveTypeId,
          status: query.status,
          startDate: query.startDate ? new Date(query.startDate) : undefined,
          endDate: query.endDate ? new Date(query.endDate) : undefined,
          page: query.page ?? 1,
          pageSize: query.pageSize ?? 20,
        });
        res.json({ success: true, data: result.data, meta: result.meta });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /balances — get leave balances
  router.get(
    '/balances',
    authMiddleware,
    validate(leaveBalancesSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const balances = await leaveService.getBalances(
          query.employeeId,
          query.year,
        );
        res.json({ success: true, data: balances });
      } catch (err) {
        next(err);
      }
    },
  );

  // ─── Leave Types ───────────────────────────────────────────────────

  // POST /types — create leave type
  router.post(
    '/types',
    authMiddleware,
    validate(createLeaveTypeSchema),
    async (req, res, next) => {
      try {
        const leaveType = await leaveService.createLeaveType(req.body);
        res.status(201).json({ success: true, data: leaveType });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /types — list leave types
  router.get(
    '/types',
    authMiddleware,
    async (req, res, next) => {
      try {
        const result = await leaveService.findAllLeaveTypes();
        res.json({ success: true, data: result.data, meta: result.meta });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /types/:id — leave type detail
  router.get(
    '/types/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        const leaveType = await leaveService.findLeaveTypeById(req.params.id as string);
        res.json({ success: true, data: leaveType });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /types/:id — update leave type
  router.put(
    '/types/:id',
    authMiddleware,
    validate(uuidParam.merge(updateLeaveTypeSchema)),
    async (req, res, next) => {
      try {
        const leaveType = await leaveService.updateLeaveType(
          req.params.id as string,
          req.body,
        );
        res.json({ success: true, data: leaveType });
      } catch (err) {
        next(err);
      }
    },
  );

  // DELETE /types/:id — deactivate leave type
  router.delete(
    '/types/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        await leaveService.deleteLeaveType(req.params.id as string);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  // ─── Leave Request Actions ─────────────────────────────────────────

  // GET /:id — leave request detail
  router.get(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        const request = await leaveService.findById(req.params.id as string);
        res.json({ success: true, data: request });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id/approve — approve leave request
  router.put(
    '/:id/approve',
    authMiddleware,
    validate(uuidParam.merge(reviewLeaveSchema)),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const request = await leaveService.approve(
          req.params.id as string,
          req.user!.sub,
          body.reviewNotes,
        );
        res.json({ success: true, data: request });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id/reject — reject leave request
  router.put(
    '/:id/reject',
    authMiddleware,
    validate(uuidParam.merge(reviewLeaveSchema)),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const request = await leaveService.reject(
          req.params.id as string,
          req.user!.sub,
          body.reviewNotes,
        );
        res.json({ success: true, data: request });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id/cancel — cancel leave request
  router.put(
    '/:id/cancel',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        const request = await leaveService.cancel(
          req.params.id as string,
          req.user!.sub,
        );
        res.json({ success: true, data: request });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
