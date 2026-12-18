import { useQuery } from '@tanstack/react-query';
import { fetchTeams, teamsQueryKeys } from '@/features/teams/api/teamsApi';

export function useTeams(enabled = true) {
  return useQuery({
    queryKey: teamsQueryKeys.list(),
    queryFn: fetchTeams,
    enabled,
  });
}
