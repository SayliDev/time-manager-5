import { useQuery } from '@tanstack/react-query';
import { fetchTeams } from '@/features/teams/api/teamsApi';

export function useTeams(enabled = true) {
  return useQuery({
    queryKey: ['teams'],
    queryFn: fetchTeams,
    enabled,
  });
}
