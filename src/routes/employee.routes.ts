import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  listEmployeesSchema,
  employeeIdParam,
  deleteEmployeeSchema,
  employeeAttendanceQuery,
  employeeLeavesQuery,
  employeeDocumentsQuery,
  directReportsQuery,
} from '../validators/employee.validator.js';
import { addEmployeeSkillSchema } from '../validators/skill.validator.js';
import { uploadDocumentSchema } from '../validators/document.validator.js';
import { EmployeeService } from '../services/employee.service.js';
import { ActivityLogService } from '../services/activity-log.service.js';
import { SkillService } from '../services/skill.service.js';
import { DocumentService } from '../services/document.service.js';
import { upload } from '../utils/file-upload.js';
import { setCSVResponseHeaders } from '../utils/csv.js';

export function createEmployeeRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const activityLogService = new ActivityLogService(prisma);
  const employeeService = new EmployeeService(prisma, activityLogService);
  const skillService = new SkillService(prisma);
  const documentService = new DocumentService(prisma);

  // POST / — create employee
  router.post(
    '/',
    authMiddleware,
    validate(createEmployeeSchema),
    async (req, res, next) => {
      try {
        const employee = await employeeService.create(req.body, req.user!.sub);
        res.status(201).json({ success: true, data: employee });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET / — list employees
  router.get(
    '/',
    authMiddleware,
    validate(listEmployeesSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await employeeService.findAll({
          search: query.search,
          departmentId: query.departmentId,
          positionId: query.positionId,
          type: query.type,
          status: query.status,
          managerId: query.managerId,
          tags: query.tags,
          includeTerminated: query.includeTerminated,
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

  // GET /export — export employees as CSV
  router.get(
    '/export',
    authMiddleware,
    validate(listEmployeesSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const csv = await employeeService.exportCSV({
          search: query.search,
          departmentId: query.departmentId,
          positionId: query.positionId,
          type: query.type,
          status: query.status,
        });
        setCSVResponseHeaders(res, 'employees.csv');
        res.send(csv);
      } catch (err) {
        next(err);
      }
    },
  );

  // POST /import — import employees from CSV
  router.post(
    '/import',
    authMiddleware,
    upload.single('file'),
    async (req, res, next) => {
      try {
        if (!req.file) {
          res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'CSV file is required' },
          });
          return;
        }
        const result = await employeeService.importCSV(
          req.file.buffer ?? (await import('node:fs')).readFileSync(req.file.path),
          req.user!.sub,
        );
        res.json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id — employee detail
  router.get(
    '/:id',
    authMiddleware,
    validate(employeeIdParam),
    async (req, res, next) => {
      try {
        const employee = await employeeService.findById(req.params.id as string);
        res.json({ success: true, data: employee });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id — update employee
  router.put(
    '/:id',
    authMiddleware,
    validate(employeeIdParam.merge(updateEmployeeSchema)),
    async (req, res, next) => {
      try {
        const employee = await employeeService.update(
          req.params.id as string,
          req.body,
          req.user!.sub,
        );
        res.json({ success: true, data: employee });
      } catch (err) {
        next(err);
      }
    },
  );

  // DELETE /:id — soft delete / terminate
  router.delete(
    '/:id',
    authMiddleware,
    validate(employeeIdParam.merge(deleteEmployeeSchema)),
    async (req, res, next) => {
      try {
        await employeeService.terminate(req.params.id as string, req.body, req.user!.sub);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id/attendance — employee attendance history
  router.get(
    '/:id/attendance',
    authMiddleware,
    validate(employeeIdParam.merge(employeeAttendanceQuery)),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await employeeService.getAttendance(req.params.id as string, {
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

  // GET /:id/leaves — employee leave history
  router.get(
    '/:id/leaves',
    authMiddleware,
    validate(employeeIdParam.merge(employeeLeavesQuery)),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await employeeService.getLeaves(req.params.id as string, {
          status: query.status,
          leaveTypeId: query.leaveTypeId,
          page: query.page ?? 1,
          pageSize: query.pageSize ?? 20,
        });
        res.json({ success: true, data: result.data, meta: result.meta });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id/skills — employee skills
  router.get(
    '/:id/skills',
    authMiddleware,
    validate(employeeIdParam),
    async (req, res, next) => {
      try {
        const skills = await employeeService.getSkills(req.params.id as string);
        res.json({ success: true, data: skills });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id/documents — employee documents
  router.get(
    '/:id/documents',
    authMiddleware,
    validate(employeeIdParam.merge(employeeDocumentsQuery)),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const documents = await employeeService.getDocuments(
          req.params.id as string,
          query.type,
        );
        res.json({ success: true, data: documents });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id/direct-reports — org chart
  router.get(
    '/:id/direct-reports',
    authMiddleware,
    validate(employeeIdParam.merge(directReportsQuery)),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const reports = await employeeService.getDirectReports(
          req.params.id as string,
          query.depth ?? 1,
        );
        res.json({ success: true, data: reports });
      } catch (err) {
        next(err);
      }
    },
  );

  // POST /:id/skills — add skill to employee
  router.post(
    '/:id/skills',
    authMiddleware,
    validate(employeeIdParam.merge(addEmployeeSkillSchema)),
    async (req, res, next) => {
      try {
        const body = req.body as any;
        const employeeSkill = await skillService.addToEmployee(req.params.id as string, {
          skillId: body.skillId,
          proficiency: body.proficiency,
          certifiedDate: body.certifiedDate
            ? new Date(body.certifiedDate)
            : undefined,
          expiryDate: body.expiryDate ? new Date(body.expiryDate) : undefined,
          certificateUrl: body.certificateUrl,
        });
        res.status(201).json({ success: true, data: employeeSkill });
      } catch (err) {
        next(err);
      }
    },
  );

  // POST /:id/documents — upload document via multer
  router.post(
    '/:id/documents',
    authMiddleware,
    upload.single('file'),
    validate(employeeIdParam.merge(uploadDocumentSchema)),
    async (req, res, next) => {
      try {
        if (!req.file) {
          res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'File is required' },
          });
          return;
        }
        const body = req.body as any;
        const document = await documentService.create({
          employeeId: req.params.id as string,
          name: body.name,
          type: body.type,
          fileUrl: req.file.path || req.file.filename,
          uploadedById: req.user!.sub,
        });
        res.status(201).json({ success: true, data: document });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
