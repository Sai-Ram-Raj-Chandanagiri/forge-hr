import api from './client';
import type {
  ApiResponse,
  HeadcountReport,
  AttendanceReport,
  LeaveSummaryReport,
  TurnoverReport,
  SkillsMatrixReport,
} from '../types';

export const getHeadcountReport = (params?: { departmentId?: string }) =>
  api.get<ApiResponse<HeadcountReport>>('/reports/headcount', { params }).then((r) => r.data);

export const getAttendanceReport = (params: { startDate: string; endDate: string; departmentId?: string }) =>
  api.get<ApiResponse<AttendanceReport>>('/reports/attendance-rate', { params }).then((r) => r.data);

export const getLeaveSummaryReport = (params?: { startDate?: string; endDate?: string; departmentId?: string }) =>
  api.get<ApiResponse<LeaveSummaryReport>>('/reports/leave-summary', { params }).then((r) => r.data);

export const getTurnoverReport = (params?: { year?: number; departmentId?: string }) =>
  api.get<ApiResponse<TurnoverReport>>('/reports/turnover', { params }).then((r) => r.data);

export const getSkillsMatrixReport = (params?: { departmentId?: string; category?: string }) =>
  api.get<ApiResponse<SkillsMatrixReport>>('/reports/skills-matrix', { params }).then((r) => r.data);
