import api from './client';
import type {
  Employee,
  ApiResponse,
  PaginationParams,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  Attendance,
  LeaveRequest,
  EmployeeSkill,
  Document,
  EmployeeStatus,
  EmployeeType,
} from '../types';

export const getEmployees = (
  params?: PaginationParams & { departmentId?: string; type?: EmployeeType; status?: EmployeeStatus },
) => api.get<ApiResponse<Employee[]>>('/employees', { params }).then((r) => r.data);

export const getEmployee = (id: string) =>
  api.get<ApiResponse<Employee>>(`/employees/${id}`).then((r) => r.data);

export const createEmployee = (data: CreateEmployeeInput) =>
  api.post<ApiResponse<Employee>>('/employees', data).then((r) => r.data);

export const updateEmployee = (id: string, data: UpdateEmployeeInput) =>
  api.patch<ApiResponse<Employee>>(`/employees/${id}`, data).then((r) => r.data);

export const deleteEmployee = (id: string) =>
  api.delete<ApiResponse<void>>(`/employees/${id}`).then((r) => r.data);

export const getEmployeeAttendance = (id: string, params?: { startDate?: string; endDate?: string }) =>
  api.get<ApiResponse<Attendance[]>>(`/employees/${id}/attendance`, { params }).then((r) => r.data);

export const getEmployeeLeaves = (id: string, params?: { status?: string }) =>
  api.get<ApiResponse<LeaveRequest[]>>(`/employees/${id}/leaves`, { params }).then((r) => r.data);

export const getEmployeeSkills = (id: string) =>
  api.get<ApiResponse<EmployeeSkill[]>>(`/employees/${id}/skills`).then((r) => r.data);

export const getEmployeeDocuments = (id: string) =>
  api.get<ApiResponse<Document[]>>(`/employees/${id}/documents`).then((r) => r.data);

export const getDirectReports = (id: string) =>
  api.get<ApiResponse<Employee[]>>(`/employees/${id}/direct-reports`).then((r) => r.data);

export const importEmployees = (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return api
    .post<ApiResponse<{ imported: number; errors: string[] }>>('/employees/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data);
};

export const exportEmployees = (params?: { departmentId?: string; status?: EmployeeStatus }) =>
  api
    .get('/employees/export', { params, responseType: 'blob' })
    .then((r) => r.data as Blob);
