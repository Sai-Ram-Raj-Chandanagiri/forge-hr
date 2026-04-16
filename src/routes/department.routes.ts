import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createDepartmentSchema,
  updateDepartmentSchema,
  listDepartmentsSchema,
  departmentEmployeesQuery,
} from '../validators/department.validator.js';
import { uuidParam } from '../validators/common.validator.js';
import { DepartmentService } from '../services/department.service.js';

export function createDepartmentRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const departmentService = new DepartmentService(prisma);

  // POST / — create department
  router.post(
    '/',
    authMiddleware,
    validate(createDepartmentSchema),
    async (req, res, next) => {
      try {
        const department = await departmentService.create(req.body);
        res.status(201).json({ success: true, data: department });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET / — list departments
  router.get(
    '/',
    authMiddleware,
    validate(listDepartmentsSchema),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await departmentService.findAll({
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

  // GET /tree — full hierarchy
  router.get(
    '/tree',
    authMiddleware,
    async (req, res, next) => {
      try {
        const tree = await departmentService.getTree();
        res.json({ success: true, data: tree });
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id — department detail
  router.get(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        const department = await departmentService.findById(req.params.id as string);
        res.json({ success: true, data: department });
      } catch (err) {
        next(err);
      }
    },
  );

  // PUT /:id — update department
  router.put(
    '/:id',
    authMiddleware,
    validate(uuidParam.merge(updateDepartmentSchema)),
    async (req, res, next) => {
      try {
        const department = await departmentService.update(
          req.params.id as string,
          req.body,
        );
        res.json({ success: true, data: department });
      } catch (err) {
        next(err);
      }
    },
  );

  // DELETE /:id — deactivate department
  router.delete(
    '/:id',
    authMiddleware,
    validate(uuidParam),
    async (req, res, next) => {
      try {
        await departmentService.deactivate(req.params.id as string);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  // GET /:id/employees — department employees
  router.get(
    '/:id/employees',
    authMiddleware,
    validate(uuidParam.merge(departmentEmployeesQuery)),
    async (req, res, next) => {
      try {
        const query = req.query as any;
        const result = await departmentService.getEmployees(req.params.id as string, {
          type: query.type,
          status: query.status,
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

  return router;
}
