import { useQuery } from '@tanstack/react-query';
import {
  fetchUser,
  fetchUsers,
  fetchTeamCandidates,
  usersQueryKeys,
} from '@/features/users/api/usersApi';
import type { User } from '@/features/users/types';

const selectActiveUsers = (users: User[]) =>
  users.filter((user) => user.deactivatedAt === null);

export function useUsers() {
  return useQuery({
    queryKey: usersQueryKeys.list(),
    queryFn: fetchUsers,
    select: selectActiveUsers,
  });
}

const selectTeamMemberCandidates = (users: User[]) =>
  users.filter((user) => user.role === 'employee' && user.deactivatedAt === null);

export function useTeamCandidates(mode: 'creation' | 'update', teamId?: string) {
  return useQuery({
    queryKey: [...usersQueryKeys.all, 'team-candidates', mode, teamId],
    queryFn: () => fetchTeamCandidates(mode, teamId),
    select: selectTeamMemberCandidates,
  });
}

export function useUser(id: string | undefined) {
  return useQuery({
    queryKey: usersQueryKeys.detail(id ?? ''),
    queryFn: () => fetchUser(id!),
    enabled: Boolean(id),
  });
}
