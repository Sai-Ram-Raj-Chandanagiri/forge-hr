import api from './client';
import type { ApiResponse, DashboardOverview } from '../types';

export const getDashboardOverview = () =>
  api.get<ApiResponse<DashboardOverview>>('/dashboard/overview').then((r) => r.data);
