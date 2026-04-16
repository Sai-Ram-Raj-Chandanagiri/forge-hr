import api from './client';
import type {
  Department,
  Employee,
  ApiResponse,
  PaginationParams,
  CreateDepartmentInput,
  UpdateDepartmentInput,
} from '../types';

export const getDepartments = (params?: PaginationParams) =>
  api.get<ApiResponse<Department[]>>('/departments', { params }).then((r) => r.data);

export const getDepartment = (id: string) =>
  api.get<ApiResponse<Department>>(`/departments/${id}`).then((r) => r.data);

export const createDepartment = (data: CreateDepartmentInput) =>
  api.post<ApiResponse<Department>>('/departments', data).then((r) => r.data);

export const updateDepartment = (id: string, data: UpdateDepartmentInput) =>
  api.patch<ApiResponse<Department>>(`/departments/${id}`, data).then((r) => r.data);

export const deleteDepartment = (id: string) =>
  api.delete<ApiResponse<void>>(`/departments/${id}`).then((r) => r.data);

export const getDepartmentTree = () =>
  api.get<ApiResponse<Department[]>>('/departments/tree').then((r) => r.data);

export const getDepartmentEmployees = (id: string, params?: PaginationParams) =>
  api.get<ApiResponse<Employee[]>>(`/departments/${id}/employees`, { params }).then((r) => r.data);
