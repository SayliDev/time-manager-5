import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createTeam,
  archiveTeam,
  teamQueryKeys,
  updateTeam,
  type CreateTeamInput,
} from '@/features/teams/api/teamsApi';

export function useTeamsMutations() {
  const queryClient = useQueryClient();
  const refreshTeams = () =>
    queryClient.invalidateQueries({ queryKey: teamQueryKeys.all });

  const create = useMutation({
    mutationFn: (input: CreateTeamInput) => createTeam(input),
    onSuccess: refreshTeams,
  });

  const update = useMutation({
    mutationFn: ({ teamId, input }: { teamId: string; input: CreateTeamInput }) =>
      updateTeam(teamId, input),
    onSuccess: refreshTeams,
  });

  const archive = useMutation({
    mutationFn: (teamId: string) => archiveTeam(teamId),
    onSuccess: refreshTeams,
  });

  return { create, update, archive };
}
