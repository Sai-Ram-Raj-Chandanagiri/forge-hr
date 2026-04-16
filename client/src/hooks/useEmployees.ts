import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as employeeApi from '../api/employees';
import type { PaginationParams, EmployeeStatus, EmployeeType, CreateEmployeeInput, UpdateEmployeeInput } from '../types';

export const useEmployees = (params?: PaginationParams & { departmentId?: string; type?: EmployeeType; status?: EmployeeStatus }) =>
  useQuery({ queryKey: ['employees', params], queryFn: () => employeeApi.getEmployees(params) });

export const useEmployee = (id: string) =>
  useQuery({ queryKey: ['employees', id], queryFn: () => employeeApi.getEmployee(id), enabled: !!id });

export const useCreateEmployee = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateEmployeeInput) => employeeApi.createEmployee(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });
};

export const useUpdateEmployee = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateEmployeeInput }) => employeeApi.updateEmployee(id, data),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['employees', id] });
    },
  });
};

export const useDeleteEmployee = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => employeeApi.deleteEmployee(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });
};

export const useEmployeeAttendance = (id: string, params?: { startDate?: string; endDate?: string }) =>
  useQuery({
    queryKey: ['employees', id, 'attendance', params],
    queryFn: () => employeeApi.getEmployeeAttendance(id, params),
    enabled: !!id,
  });

export const useEmployeeLeaves = (id: string, params?: { status?: string }) =>
  useQuery({
    queryKey: ['employees', id, 'leaves', params],
    queryFn: () => employeeApi.getEmployeeLeaves(id, params),
    enabled: !!id,
  });

export const useEmployeeSkills = (id: string) =>
  useQuery({
    queryKey: ['employees', id, 'skills'],
    queryFn: () => employeeApi.getEmployeeSkills(id),
    enabled: !!id,
  });

export const useEmployeeDocuments = (id: string) =>
  useQuery({
    queryKey: ['employees', id, 'documents'],
    queryFn: () => employeeApi.getEmployeeDocuments(id),
    enabled: !!id,
  });

export const useDirectReports = (id: string) =>
  useQuery({
    queryKey: ['employees', id, 'direct-reports'],
    queryFn: () => employeeApi.getDirectReports(id),
    enabled: !!id,
  });

export const useImportEmployees = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => employeeApi.importEmployees(file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });
};

export const useExportEmployees = () =>
  useMutation({
    mutationFn: (params?: { departmentId?: string; status?: EmployeeStatus }) => employeeApi.exportEmployees(params),
  });
