import {
  fetchTimeSummary,
  timeQueryKeys,
} from '@/features/dashboard/api/dashboardApi';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

export function useTimeSummary(
  userId: string | undefined,
  from: string,
  to: string,
) {
  return useQuery({
    queryKey: timeQueryKeys.summary(userId ?? '', from, to),
    queryFn: () => fetchTimeSummary(userId!, from, to),
    enabled: Boolean(userId),
    placeholderData: keepPreviousData,
  });
}
