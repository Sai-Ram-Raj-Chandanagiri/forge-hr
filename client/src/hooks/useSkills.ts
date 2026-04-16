import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as skillApi from '../api/skills';
import type {
  PaginationParams,
  CreateSkillInput,
  UpdateSkillInput,
  AddEmployeeSkillInput,
  UpdateEmployeeSkillInput,
} from '../types';

// --- Skill Catalog ---

export const useSkills = (params?: PaginationParams & { category?: string }) =>
  useQuery({ queryKey: ['skills', params], queryFn: () => skillApi.getSkills(params) });

export const useSkill = (id: string) =>
  useQuery({ queryKey: ['skills', id], queryFn: () => skillApi.getSkill(id), enabled: !!id });

export const useCreateSkill = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSkillInput) => skillApi.createSkill(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['skills'] }),
  });
};

export const useUpdateSkill = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSkillInput }) => skillApi.updateSkill(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['skills'] }),
  });
};

export const useDeleteSkill = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => skillApi.deleteSkill(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['skills'] }),
  });
};

// --- Employee Skills ---

export const useAddEmployeeSkill = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AddEmployeeSkillInput) => skillApi.addEmployeeSkill(data),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['employees', variables.employeeId, 'skills'] });
      qc.invalidateQueries({ queryKey: ['skills'] });
    },
  });
};

export const useUpdateEmployeeSkill = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateEmployeeSkillInput }) =>
      skillApi.updateEmployeeSkill(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['skills'] });
    },
  });
};

export const useRemoveEmployeeSkill = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => skillApi.removeEmployeeSkill(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['skills'] });
    },
  });
};
