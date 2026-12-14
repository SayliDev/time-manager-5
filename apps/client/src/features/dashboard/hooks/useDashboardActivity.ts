import { useQuery } from '@tanstack/react-query';
import {
  fetchDashboardActivity,
  managerDashboardQueryKeys,
} from '@/features/dashboard/api/managerDashboardApi';

const DEFAULT_ACTIVITY_LIMIT = 10;

export function useDashboardActivity(limit = DEFAULT_ACTIVITY_LIMIT) {
  return useQuery({
    queryKey: managerDashboardQueryKeys.activity(limit),
    queryFn: () => fetchDashboardActivity(limit),
  });
}
