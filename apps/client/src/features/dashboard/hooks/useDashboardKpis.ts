import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchDashboardKpis,
  managerDashboardQueryKeys,
} from '@/features/dashboard/api/managerDashboardApi';
import type { DashboardPeriod } from '@/features/dashboard/types';

export function useDashboardKpis(period: DashboardPeriod) {
  return useQuery({
    queryKey: managerDashboardQueryKeys.kpis(period),
    queryFn: () => fetchDashboardKpis(period),
    placeholderData: keepPreviousData,
  });
}
