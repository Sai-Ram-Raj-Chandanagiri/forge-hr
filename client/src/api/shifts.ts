import api from './client';
import type {
  Shift,
  ShiftAssignment,
  ApiResponse,
  PaginationParams,
  CreateShiftInput,
  UpdateShiftInput,
  ShiftAssignmentStatus,
} from '../types';

export const getShifts = (params?: PaginationParams & { departmentId?: string; startDate?: string; endDate?: string }) =>
  api.get<ApiResponse<Shift[]>>('/shifts', { params }).then((r) => r.data);

export const getShift = (id: string) =>
  api.get<ApiResponse<Shift>>(`/shifts/${id}`).then((r) => r.data);

export const createShift = (data: CreateShiftInput) =>
  api.post<ApiResponse<Shift>>('/shifts', data).then((r) => r.data);

export const updateShift = (id: string, data: UpdateShiftInput) =>
  api.patch<ApiResponse<Shift>>(`/shifts/${id}`, data).then((r) => r.data);

export const deleteShift = (id: string) =>
  api.delete<ApiResponse<void>>(`/shifts/${id}`).then((r) => r.data);

export const getShiftCalendar = (params: { startDate: string; endDate: string; departmentId?: string }) =>
  api.get<ApiResponse<Shift[]>>('/shifts/calendar', { params }).then((r) => r.data);

export const assignShift = (shiftId: string, employeeIds: string[]) =>
  api.post<ApiResponse<ShiftAssignment[]>>(`/shifts/${shiftId}/assign`, { employeeIds }).then((r) => r.data);

export const updateAssignment = (
  shiftId: string,
  assignmentId: string,
  data: { status?: ShiftAssignmentStatus; notes?: string },
) =>
  api.patch<ApiResponse<ShiftAssignment>>(`/shifts/${shiftId}/assignments/${assignmentId}`, data).then((r) => r.data);
