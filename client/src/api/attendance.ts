import api from './client';
import type {
  Attendance,
  AttendanceSummary,
  AttendanceStatus,
  ApiResponse,
  PaginationParams,
} from '../types';

export const getAttendanceList = (
  params?: PaginationParams & { employeeId?: string; date?: string; startDate?: string; endDate?: string; status?: AttendanceStatus },
) => api.get<ApiResponse<Attendance[]>>('/attendance', { params }).then((r) => r.data);

export const checkIn = (data: { employeeId: string; notes?: string }) =>
  api.post<ApiResponse<Attendance>>('/attendance/check-in', data).then((r) => r.data);

export const checkOut = (data: { employeeId: string; notes?: string }) =>
  api.post<ApiResponse<Attendance>>('/attendance/check-out', data).then((r) => r.data);

export const getAttendanceSummary = (params: { startDate: string; endDate: string; departmentId?: string }) =>
  api.get<ApiResponse<AttendanceSummary>>('/attendance/summary', { params }).then((r) => r.data);

export const getTodayAttendance = (params?: { departmentId?: string }) =>
  api.get<ApiResponse<Attendance[]>>('/attendance/today', { params }).then((r) => r.data);

export const updateAttendance = (id: string, data: { status?: AttendanceStatus; notes?: string; checkInTime?: string; checkOutTime?: string }) =>
  api.patch<ApiResponse<Attendance>>(`/attendance/${id}`, data).then((r) => r.data);
