import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as onboardingApi from '../api/onboarding';
import type {
  PaginationParams,
  OnboardingStatus,
  CreateOnboardingTemplateInput,
  UpdateOnboardingTemplateInput,
} from '../types';

// --- Templates ---

export const useOnboardingTemplates = (params?: PaginationParams & { departmentId?: string }) =>
  useQuery({ queryKey: ['onboarding-templates', params], queryFn: () => onboardingApi.getOnboardingTemplates(params) });

export const useOnboardingTemplate = (id: string) =>
  useQuery({
    queryKey: ['onboarding-templates', id],
    queryFn: () => onboardingApi.getOnboardingTemplate(id),
    enabled: !!id,
  });

export const useCreateOnboardingTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateOnboardingTemplateInput) => onboardingApi.createOnboardingTemplate(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['onboarding-templates'] }),
  });
};

export const useUpdateOnboardingTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateOnboardingTemplateInput }) =>
      onboardingApi.updateOnboardingTemplate(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['onboarding-templates'] }),
  });
};

export const useDeleteOnboardingTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => onboardingApi.deleteOnboardingTemplate(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['onboarding-templates'] }),
  });
};

// --- Assignment & Progress ---

export const useAssignOnboarding = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { employeeId: string; templateId: string }) => onboardingApi.assignOnboarding(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['onboarding-progress'] }),
  });
};

export const useOnboardingProgress = (params?: PaginationParams & { employeeId?: string; status?: OnboardingStatus }) =>
  useQuery({ queryKey: ['onboarding-progress', params], queryFn: () => onboardingApi.getOnboardingProgress(params) });

export const useEmployeeOnboarding = (employeeId: string) =>
  useQuery({
    queryKey: ['onboarding-progress', employeeId],
    queryFn: () => onboardingApi.getEmployeeOnboarding(employeeId),
    enabled: !!employeeId,
  });

export const useUpdateOnboardingTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      progressId,
      taskId,
      data,
    }: {
      progressId: string;
      taskId: string;
      data: { completed: boolean; notes?: string };
    }) => onboardingApi.updateTask(progressId, taskId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['onboarding-progress'] }),
  });
};
