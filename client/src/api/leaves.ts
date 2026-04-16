import api from './client';
import type {
  LeaveRequest,
  LeaveType,
  LeaveBalance,
  LeaveRequestStatus,
  ApiResponse,
  PaginationParams,
  CreateLeaveRequestInput,
  CreateLeaveTypeInput,
  UpdateLeaveTypeInput,
} from '../types';

// --- Leave Requests ---

export const getLeaveRequests = (
  params?: PaginationParams & { employeeId?: string; status?: LeaveRequestStatus; leaveTypeId?: string },
) => api.get<ApiResponse<LeaveRequest[]>>('/leaves', { params }).then((r) => r.data);

export const getLeaveRequest = (id: string) =>
  api.get<ApiResponse<LeaveRequest>>(`/leaves/${id}`).then((r) => r.data);

export const createLeaveRequest = (data: CreateLeaveRequestInput) =>
  api.post<ApiResponse<LeaveRequest>>('/leaves', data).then((r) => r.data);

export const approveLeaveRequest = (id: string) =>
  api.post<ApiResponse<LeaveRequest>>(`/leaves/${id}/approve`).then((r) => r.data);

export const rejectLeaveRequest = (id: string, reason?: string) =>
  api.post<ApiResponse<LeaveRequest>>(`/leaves/${id}/reject`, { reason }).then((r) => r.data);

export const cancelLeaveRequest = (id: string) =>
  api.post<ApiResponse<LeaveRequest>>(`/leaves/${id}/cancel`).then((r) => r.data);

// --- Leave Balances ---

export const getLeaveBalances = (params?: { employeeId?: string; year?: number }) =>
  api.get<ApiResponse<LeaveBalance[]>>('/leaves/balances', { params }).then((r) => r.data);

// --- Leave Types ---

export const getLeaveTypes = () =>
  api.get<ApiResponse<LeaveType[]>>('/leave-types').then((r) => r.data);

export const getLeaveType = (id: string) =>
  api.get<ApiResponse<LeaveType>>(`/leave-types/${id}`).then((r) => r.data);

export const createLeaveType = (data: CreateLeaveTypeInput) =>
  api.post<ApiResponse<LeaveType>>('/leave-types', data).then((r) => r.data);

export const updateLeaveType = (id: string, data: UpdateLeaveTypeInput) =>
  api.patch<ApiResponse<LeaveType>>(`/leave-types/${id}`, data).then((r) => r.data);

export const deleteLeaveType = (id: string) =>
  api.delete<ApiResponse<void>>(`/leave-types/${id}`).then((r) => r.data);
