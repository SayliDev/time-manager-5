import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchWorkSessions,
  timeQueryKeys,
  toTimeEntry,
  type WorkSessionDto,
} from '@/features/dashboard/api/dashboardApi';

function toTimeEntries(sessions: WorkSessionDto[]) {
  return sessions.map(toTimeEntry);
}

export function useTimeEntries(
  userId: string | undefined,
  from: string,
  to: string,
) {
  return useQuery({
    queryKey: timeQueryKeys.sessions(userId ?? '', from, to),
    queryFn: () => fetchWorkSessions(userId!, from, to),
    enabled: Boolean(userId),
    select: toTimeEntries,
    placeholderData: keepPreviousData,
  });
}
