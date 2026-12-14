import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { myEntries, teams, weekHours } from '@/data/mock';

const MIN_LATENCY_MS = 600;
const MAX_LATENCY_MS = 1400;

function simulateRequest<T>(data: T): Promise<T> {
  const latency =
    MIN_LATENCY_MS + Math.random() * (MAX_LATENCY_MS - MIN_LATENCY_MS);
  return new Promise((resolve) => setTimeout(() => resolve(data), latency));
}

export const mockQueryKeys = {
  teams: ['demo', 'teams'] as const,
  userHours: (userId: string | undefined) => ['hours', 'user', userId] as const,
  timeEntries: (userId: string | undefined) =>
    ['time-entries', userId] as const,
};

export function useTeams() {
  return useQuery({
    queryKey: mockQueryKeys.teams,
    queryFn: () => simulateRequest(teams),
  });
}

export function useUserHours(userId: string | undefined) {
  return useQuery({
    queryKey: mockQueryKeys.userHours(userId),
    queryFn: () => simulateRequest(weekHours),
    enabled: Boolean(userId),
    placeholderData: keepPreviousData,
  });
}

export function useTimeEntries(userId: string | undefined) {
  return useQuery({
    queryKey: mockQueryKeys.timeEntries(userId),
    queryFn: () => simulateRequest(myEntries),
    enabled: Boolean(userId),
    placeholderData: keepPreviousData,
  });
}
