import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  checkInSchema,
  checkOutSchema,
  listAttendanceSchema,
  updateAttendanceSchema,
  attendanceSummarySchema,
  attendanceTodaySchema,
} from '../validators/attendance.validator.js';
import { uuidParam } from '../validators/common.validator.js';
import { AttendanceService } from '../services/attendance.service.js';
import { ActivityLogService } from '../services/activity-log.service.js';

export function createAttendanceRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const activityLogService = new ActivityLogService(prisma);
  const attendanceService = new AttendanceService(prisma, activityLogService);

  // POST /check-in — check in
  router.post(
    '/check-in',
    authMiddleware,
    validate(checkInSchema),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const attendance = await attendanceService.checkIn(
          body.employeeId,
          body.notes,
          req.user!.sub,
        );
        res.status(201).json({ success: true, data: attendance });
      } catch (err) {
        next(err);
      }
    },
  );

  // POST /check-out — check out
  router.post(
    '/check-out',
    authMiddleware,
    validate(checkOutSchema),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const attendance = await attendanceService.checkOut(
          body.employeeId,
          body.notes,
          req.user!.sub,
        );
        res.json({ success: true, data: attendance });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET / — list attendance records
  router.get(
    '/',
    authMiddleware,
    validate(listAttendanceSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await attendanceService.findAll({
          employeeId: query.employeeId,
          departmentId: query.departmentId,
          date: query.date ? new Date(query.date) : undefined,
          startDate: query.startDate ? new Date(query.startDate) : undefined,
          endDate: query.endDate ? new Date(query.endDate) : undefined,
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

  // GET /summary — monthly summary
  router.get(
    '/summary',
    authMiddleware,
    validate(attendanceSummarySchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const summary = await attendanceService.getSummary(
          query.month,
          query.departmentId,
          query.employeeId,
        );
        res.json({ success: true, data: summary });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /today — today's overview
  router.get(
    '/today',
    authMiddleware,
    validate(attendanceTodaySchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const overview = await attendanceService.getToday(query.departmentId);
        res.json({ success: true, data: overview });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id — update attendance record
  router.put(
    '/:id',
    authMiddleware,
    validate(uuidParam.merge(updateAttendanceSchema)),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const attendance = await attendanceService.update(
          req.params.id as string,
          {
            checkIn: body.checkIn ? new Date(body.checkIn) : undefined,
            checkOut: body.checkOut ? new Date(body.checkOut) : undefined,
            status: body.status,
            notes: body.notes,
          },
          req.user!.sub,
        );
        res.json({ success: true, data: attendance });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
