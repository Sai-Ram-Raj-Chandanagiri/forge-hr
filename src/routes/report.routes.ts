import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  headcountReportSchema,
  attendanceRateSchema,
  leaveSummarySchema,
  turnoverReportSchema,
  skillsMatrixSchema,
} from '../validators/report.validator.js';
import { ReportService } from '../services/report.service.js';

export function createReportRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const reportService = new ReportService(prisma);

  // GET /headcount — headcount report
  router.get(
    '/headcount',
    authMiddleware,
    validate(headcountReportSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const report = await reportService.getHeadcount(
          query.departmentId,
          query.asOfDate ? new Date(query.asOfDate) : undefined,
        );
        res.json({ success: true, data: report });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /attendance-rate — attendance rate report
  router.get(
    '/attendance-rate',
    authMiddleware,
    validate(attendanceRateSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        // Default to last 30 days if no dates provided
        const endDate = query.endDate ? new Date(query.endDate) : new Date();
        const startDate = query.startDate
          ? new Date(query.startDate)
          : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);

        const report = await reportService.getAttendanceRate(
          startDate,
          endDate,
          query.departmentId,
          query.groupBy,
        );
        res.json({ success: true, data: report });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /leave-summary — leave summary report
  router.get(
    '/leave-summary',
    authMiddleware,
    validate(leaveSummarySchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const report = await reportService.getLeaveSummary(
          query.year,
          query.departmentId,
          query.leaveTypeId,
        );
        res.json({ success: true, data: report });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /turnover — turnover report
  router.get(
    '/turnover',
    authMiddleware,
    validate(turnoverReportSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        // Default to last 12 months if no dates provided
        const endDate = query.endDate ? new Date(query.endDate) : new Date();
        const startDate = query.startDate
          ? new Date(query.startDate)
          : new Date(
              endDate.getFullYear() - 1,
              endDate.getMonth(),
              endDate.getDate(),
            );

        const report = await reportService.getTurnover(
          startDate,
          endDate,
          query.departmentId,
        );
        res.json({ success: true, data: report });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /skills-matrix — skills matrix report
  router.get(
    '/skills-matrix',
    authMiddleware,
    validate(skillsMatrixSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const report = await reportService.getSkillsMatrix(
          query.departmentId,
          query.category,
        );
        res.json({ success: true, data: report });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
