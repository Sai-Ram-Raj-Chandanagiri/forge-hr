import { useQuery } from '@tanstack/react-query';
import * as dashboardApi from '../api/dashboard';

export const useDashboardOverview = () =>
  useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: () => dashboardApi.getDashboardOverview(),
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
  });
