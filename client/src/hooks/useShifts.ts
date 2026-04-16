import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as shiftApi from '../api/shifts';
import type { PaginationParams, CreateShiftInput, UpdateShiftInput, ShiftAssignmentStatus } from '../types';

export const useShifts = (params?: PaginationParams & { departmentId?: string; startDate?: string; endDate?: string }) =>
  useQuery({ queryKey: ['shifts', params], queryFn: () => shiftApi.getShifts(params) });

export const useShift = (id: string) =>
  useQuery({ queryKey: ['shifts', id], queryFn: () => shiftApi.getShift(id), enabled: !!id });

export const useShiftCalendar = (params: { startDate: string; endDate: string; departmentId?: string }) =>
  useQuery({
    queryKey: ['shifts', 'calendar', params],
    queryFn: () => shiftApi.getShiftCalendar(params),
    enabled: !!params.startDate && !!params.endDate,
  });

export const useCreateShift = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateShiftInput) => shiftApi.createShift(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['shifts'] });
    },
  });
};

export const useUpdateShift = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateShiftInput }) => shiftApi.updateShift(id, data),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['shifts'] });
      qc.invalidateQueries({ queryKey: ['shifts', id] });
    },
  });
};

export const useDeleteShift = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => shiftApi.deleteShift(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shifts'] }),
  });
};

export const useAssignShift = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ shiftId, employeeIds }: { shiftId: string; employeeIds: string[] }) =>
      shiftApi.assignShift(shiftId, employeeIds),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shifts'] }),
  });
};

export const useUpdateShiftAssignment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      shiftId,
      assignmentId,
      data,
    }: {
      shiftId: string;
      assignmentId: string;
      data: { status?: ShiftAssignmentStatus; notes?: string };
    }) => shiftApi.updateAssignment(shiftId, assignmentId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shifts'] }),
  });
};
