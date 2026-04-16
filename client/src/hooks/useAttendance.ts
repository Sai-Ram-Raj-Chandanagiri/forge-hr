import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as attendanceApi from '../api/attendance';
import type { PaginationParams, AttendanceStatus } from '../types';

export const useAttendanceList = (
  params?: PaginationParams & { employeeId?: string; date?: string; startDate?: string; endDate?: string; status?: AttendanceStatus },
) =>
  useQuery({ queryKey: ['attendance', params], queryFn: () => attendanceApi.getAttendanceList(params) });

export const useTodayAttendance = (params?: { departmentId?: string }) =>
  useQuery({ queryKey: ['attendance', 'today', params], queryFn: () => attendanceApi.getTodayAttendance(params) });

export const useAttendanceSummary = (params: { startDate: string; endDate: string; departmentId?: string }) =>
  useQuery({
    queryKey: ['attendance', 'summary', params],
    queryFn: () => attendanceApi.getAttendanceSummary(params),
    enabled: !!params.startDate && !!params.endDate,
  });

export const useCheckIn = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { employeeId: string; notes?: string }) => attendanceApi.checkIn(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
    },
  });
};

export const useCheckOut = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { employeeId: string; notes?: string }) => attendanceApi.checkOut(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
    },
  });
};

export const useUpdateAttendance = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { status?: AttendanceStatus; notes?: string; checkInTime?: string; checkOutTime?: string };
    }) => attendanceApi.updateAttendance(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance'] }),
  });
};
