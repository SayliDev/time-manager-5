import { useQuery } from '@tanstack/react-query';
import { fetchTeams, teamQueryKeys } from '@/features/teams/api/teamsApi';

export function useTeams(enabled = true) {
  return useQuery({
    queryKey: teamQueryKeys.list(),
    queryFn: fetchTeams,
    enabled,
  });
}
