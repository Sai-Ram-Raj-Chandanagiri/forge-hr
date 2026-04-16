import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as departmentApi from '../api/departments';
import type { PaginationParams, CreateDepartmentInput, UpdateDepartmentInput } from '../types';

export const useDepartments = (params?: PaginationParams) =>
  useQuery({ queryKey: ['departments', params], queryFn: () => departmentApi.getDepartments(params) });

export const useDepartment = (id: string) =>
  useQuery({ queryKey: ['departments', id], queryFn: () => departmentApi.getDepartment(id), enabled: !!id });

export const useDepartmentTree = () =>
  useQuery({ queryKey: ['departments', 'tree'], queryFn: () => departmentApi.getDepartmentTree() });

export const useDepartmentEmployees = (id: string, params?: PaginationParams) =>
  useQuery({
    queryKey: ['departments', id, 'employees', params],
    queryFn: () => departmentApi.getDepartmentEmployees(id, params),
    enabled: !!id,
  });

export const useCreateDepartment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateDepartmentInput) => departmentApi.createDepartment(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] });
    },
  });
};

export const useUpdateDepartment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateDepartmentInput }) => departmentApi.updateDepartment(id, data),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['departments'] });
      qc.invalidateQueries({ queryKey: ['departments', id] });
    },
  });
};

export const useDeleteDepartment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => departmentApi.deleteDepartment(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['departments'] }),
  });
};
