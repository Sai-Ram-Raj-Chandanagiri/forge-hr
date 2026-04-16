import api from './client';
import type {
  Skill,
  EmployeeSkill,
  ApiResponse,
  PaginationParams,
  CreateSkillInput,
  UpdateSkillInput,
  AddEmployeeSkillInput,
  UpdateEmployeeSkillInput,
} from '../types';

// --- Skill Catalog ---

export const getSkills = (params?: PaginationParams & { category?: string }) =>
  api.get<ApiResponse<Skill[]>>('/skills', { params }).then((r) => r.data);

export const getSkill = (id: string) =>
  api.get<ApiResponse<Skill>>(`/skills/${id}`).then((r) => r.data);

export const createSkill = (data: CreateSkillInput) =>
  api.post<ApiResponse<Skill>>('/skills', data).then((r) => r.data);

export const updateSkill = (id: string, data: UpdateSkillInput) =>
  api.patch<ApiResponse<Skill>>(`/skills/${id}`, data).then((r) => r.data);

export const deleteSkill = (id: string) =>
  api.delete<ApiResponse<void>>(`/skills/${id}`).then((r) => r.data);

// --- Employee Skills ---

export const addEmployeeSkill = (data: AddEmployeeSkillInput) =>
  api.post<ApiResponse<EmployeeSkill>>('/skills/employee', data).then((r) => r.data);

export const updateEmployeeSkill = (id: string, data: UpdateEmployeeSkillInput) =>
  api.patch<ApiResponse<EmployeeSkill>>(`/skills/employee/${id}`, data).then((r) => r.data);

export const removeEmployeeSkill = (id: string) =>
  api.delete<ApiResponse<void>>(`/skills/employee/${id}`).then((r) => r.data);
