import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as leaveApi from '../api/leaves';
import type {
  PaginationParams,
  LeaveRequestStatus,
  CreateLeaveRequestInput,
  CreateLeaveTypeInput,
  UpdateLeaveTypeInput,
} from '../types';

// --- Leave Requests ---

export const useLeaveRequests = (
  params?: PaginationParams & { employeeId?: string; status?: LeaveRequestStatus; leaveTypeId?: string },
) => useQuery({ queryKey: ['leaves', params], queryFn: () => leaveApi.getLeaveRequests(params) });

export const useLeaveRequest = (id: string) =>
  useQuery({ queryKey: ['leaves', id], queryFn: () => leaveApi.getLeaveRequest(id), enabled: !!id });

export const useCreateLeaveRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateLeaveRequestInput) => leaveApi.createLeaveRequest(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leaves'] });
      qc.invalidateQueries({ queryKey: ['leave-balances'] });
    },
  });
};

export const useApproveLeaveRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leaveApi.approveLeaveRequest(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leaves'] });
      qc.invalidateQueries({ queryKey: ['leave-balances'] });
    },
  });
};

export const useRejectLeaveRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => leaveApi.rejectLeaveRequest(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leaves'] }),
  });
};

export const useCancelLeaveRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leaveApi.cancelLeaveRequest(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leaves'] });
      qc.invalidateQueries({ queryKey: ['leave-balances'] });
    },
  });
};

// --- Leave Balances ---

export const useLeaveBalances = (params?: { employeeId?: string; year?: number }) =>
  useQuery({ queryKey: ['leave-balances', params], queryFn: () => leaveApi.getLeaveBalances(params) });

// --- Leave Types ---

export const useLeaveTypes = () =>
  useQuery({ queryKey: ['leave-types'], queryFn: () => leaveApi.getLeaveTypes() });

export const useLeaveType = (id: string) =>
  useQuery({ queryKey: ['leave-types', id], queryFn: () => leaveApi.getLeaveType(id), enabled: !!id });

export const useCreateLeaveType = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateLeaveTypeInput) => leaveApi.createLeaveType(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leave-types'] }),
  });
};

export const useUpdateLeaveType = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateLeaveTypeInput }) => leaveApi.updateLeaveType(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leave-types'] }),
  });
};

export const useDeleteLeaveType = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leaveApi.deleteLeaveType(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leave-types'] }),
  });
};
