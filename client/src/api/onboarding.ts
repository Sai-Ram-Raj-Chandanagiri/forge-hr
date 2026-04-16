import api from './client';
import type {
  OnboardingTemplate,
  OnboardingProgress,
  ApiResponse,
  PaginationParams,
  CreateOnboardingTemplateInput,
  UpdateOnboardingTemplateInput,
  OnboardingStatus,
} from '../types';

// --- Templates ---

export const getOnboardingTemplates = (params?: PaginationParams & { departmentId?: string }) =>
  api.get<ApiResponse<OnboardingTemplate[]>>('/onboarding/templates', { params }).then((r) => r.data);

export const getOnboardingTemplate = (id: string) =>
  api.get<ApiResponse<OnboardingTemplate>>(`/onboarding/templates/${id}`).then((r) => r.data);

export const createOnboardingTemplate = (data: CreateOnboardingTemplateInput) =>
  api.post<ApiResponse<OnboardingTemplate>>('/onboarding/templates', data).then((r) => r.data);

export const updateOnboardingTemplate = (id: string, data: UpdateOnboardingTemplateInput) =>
  api.patch<ApiResponse<OnboardingTemplate>>(`/onboarding/templates/${id}`, data).then((r) => r.data);

export const deleteOnboardingTemplate = (id: string) =>
  api.delete<ApiResponse<void>>(`/onboarding/templates/${id}`).then((r) => r.data);

// --- Assignment & Progress ---

export const assignOnboarding = (data: { employeeId: string; templateId: string }) =>
  api.post<ApiResponse<OnboardingProgress>>('/onboarding/assign', data).then((r) => r.data);

export const getOnboardingProgress = (params?: PaginationParams & { employeeId?: string; status?: OnboardingStatus }) =>
  api.get<ApiResponse<OnboardingProgress[]>>('/onboarding/progress', { params }).then((r) => r.data);

export const getEmployeeOnboarding = (employeeId: string) =>
  api.get<ApiResponse<OnboardingProgress>>(`/onboarding/progress/${employeeId}`).then((r) => r.data);

export const updateTask = (progressId: string, taskId: string, data: { completed: boolean; notes?: string }) =>
  api.patch<ApiResponse<OnboardingProgress>>(`/onboarding/progress/${progressId}/tasks/${taskId}`, data).then((r) => r.data);
