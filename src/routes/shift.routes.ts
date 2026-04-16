import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createShiftSchema,
  updateShiftSchema,
  listShiftsSchema,
  assignShiftSchema,
  updateAssignmentSchema,
  shiftCalendarSchema,
} from '../validators/shift.validator.js';
import { uuidParam } from '../validators/common.validator.js';
import { ShiftService } from '../services/shift.service.js';
import { ActivityLogService } from '../services/activity-log.service.js';

export function createShiftRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const activityLogService = new ActivityLogService(prisma);
  const shiftService = new ShiftService(prisma, activityLogService);

  // POST / — create shift
  router.post(
    '/',
    authMiddleware,
    validate(createShiftSchema),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const shift = await shiftService.create(
          {
            name: body.name,
            date: new Date(body.date),
            startTime: new Date(body.startTime),
            endTime: new Date(body.endTime),
            departmentId: body.departmentId,
            notes: body.notes,
            capacity: body.capacity,
          },
          req.user!.sub,
        );
        res.status(201).json({ success: true, data: shift });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET / — list shifts
  router.get(
    '/',
    authMiddleware,
    validate(listShiftsSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await shiftService.findAll({
          startDate: query.startDate ? new Date(query.startDate) : undefined,
          endDate: query.endDate ? new Date(query.endDate) : undefined,
          departmentId: query.departmentId,
          employeeId: query.employeeId,
          status: query.status,
          page: query.page ?? 1,
          pageSize: query.pageSize ?? 20,
        });
        res.json({ success: true, data: result.data, meta: result.meta });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /calendar — calendar events
  router.get(
    '/calendar',
    authMiddleware,
    validate(shiftCalendarSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const events = await shiftService.getCalendarEvents(
          new Date(query.start),
          new Date(query.end),
          query.departmentId,
        );
        res.json({ success: true, data: events });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id — shift detail
  router.get(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        const shift = await shiftService.findById(req.params.id as string);
        res.json({ success: true, data: shift });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id — update shift
  router.put(
    '/:id',
    authMiddleware,
    validate(uuidParam.merge(updateShiftSchema)),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const updateData: Record<string, unknown> = {};
        if (body.name !== undefined) updateData.name = body.name;
        if (body.date !== undefined) updateData.date = new Date(body.date);
        if (body.startTime !== undefined) updateData.startTime = new Date(body.startTime);
        if (body.endTime !== undefined) updateData.endTime = new Date(body.endTime);
        if (body.departmentId !== undefined) updateData.departmentId = body.departmentId;
        if (body.capacity !== undefined) updateData.capacity = body.capacity;
        if (body.notes !== undefined) updateData.notes = body.notes;
        if (body.status !== undefined) updateData.status = body.status;

        const shift = await shiftService.update(req.params.id as string, updateData as any);
        res.json({ success: true, data: shift });
      } catch (err) {
        next(err);
      }
    },
  );

  // DELETE /:id — cancel shift
  router.delete(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        await shiftService.cancel(req.params.id as string, req.user!.sub);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  // POST /:id/assign — assign employee to shift
  router.post(
    '/:id/assign',
    authMiddleware,
    validate(uuidParam.merge(assignShiftSchema)),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const assignment = await shiftService.assign(
          req.params.id as string,
          body.employeeId,
          req.user!.sub,
        );
        res.status(201).json({ success: true, data: assignment });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /assignments/:id — update assignment status
  router.put(
    '/assignments/:id',
    authMiddleware,
    validate(uuidParam.merge(updateAssignmentSchema)),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const assignment = await shiftService.updateAssignment(
          req.params.id as string,
          body.status,
          req.user!.sub,
        );
        res.json({ success: true, data: assignment });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
