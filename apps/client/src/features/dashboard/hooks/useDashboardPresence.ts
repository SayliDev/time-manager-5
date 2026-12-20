import { useQuery } from '@tanstack/react-query';
import {
  fetchDashboardPresence,
  managerDashboardQueryKeys,
} from '@/features/dashboard/api/managerDashboardApi';

export function useDashboardPresence() {
  return useQuery({
    queryKey: managerDashboardQueryKeys.presence(),
    queryFn: fetchDashboardPresence,
  });
}
