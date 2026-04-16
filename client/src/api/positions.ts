import api from './client';
import type {
  Position,
  ApiResponse,
  PaginationParams,
  CreatePositionInput,
  UpdatePositionInput,
} from '../types';

export const getPositions = (params?: PaginationParams & { departmentId?: string }) =>
  api.get<ApiResponse<Position[]>>('/positions', { params }).then((r) => r.data);

export const getPosition = (id: string) =>
  api.get<ApiResponse<Position>>(`/positions/${id}`).then((r) => r.data);

export const createPosition = (data: CreatePositionInput) =>
  api.post<ApiResponse<Position>>('/positions', data).then((r) => r.data);

export const updatePosition = (id: string, data: UpdatePositionInput) =>
  api.patch<ApiResponse<Position>>(`/positions/${id}`, data).then((r) => r.data);

export const deletePosition = (id: string) =>
  api.delete<ApiResponse<void>>(`/positions/${id}`).then((r) => r.data);
