import { useQuery } from '@tanstack/react-query';
import * as reportApi from '../api/reports';

export const useHeadcountReport = (params?: { departmentId?: string }) =>
  useQuery({ queryKey: ['reports', 'headcount', params], queryFn: () => reportApi.getHeadcountReport(params) });

export const useAttendanceReport = (params: { startDate: string; endDate: string; departmentId?: string }) =>
  useQuery({
    queryKey: ['reports', 'attendance', params],
    queryFn: () => reportApi.getAttendanceReport(params),
    enabled: !!params.startDate && !!params.endDate,
  });

export const useLeaveSummaryReport = (params?: { startDate?: string; endDate?: string; departmentId?: string }) =>
  useQuery({ queryKey: ['reports', 'leave-summary', params], queryFn: () => reportApi.getLeaveSummaryReport(params) });

export const useTurnoverReport = (params?: { year?: number; departmentId?: string }) =>
  useQuery({ queryKey: ['reports', 'turnover', params], queryFn: () => reportApi.getTurnoverReport(params) });

export const useSkillsMatrixReport = (params?: { departmentId?: string; category?: string }) =>
  useQuery({ queryKey: ['reports', 'skills-matrix', params], queryFn: () => reportApi.getSkillsMatrixReport(params) });
