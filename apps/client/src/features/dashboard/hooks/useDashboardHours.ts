import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchDashboardHours,
  managerDashboardQueryKeys,
} from '@/features/dashboard/api/managerDashboardApi';
import type { DashboardPeriod } from '@/features/dashboard/types';

export function useDashboardHours(period: DashboardPeriod) {
  return useQuery({
    queryKey: managerDashboardQueryKeys.hours(period),
    queryFn: () => fetchDashboardHours(period),
    placeholderData: keepPreviousData,
  });
}
