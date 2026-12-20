import { useMemo } from 'react';
import { useDashboardPresence } from '@/features/dashboard/hooks/useDashboardPresence';
import { useUsers } from '@/features/users/hooks/useUsers';
import type { User } from '@/features/users/types';

export function useUsersWithPresence() {
  const usersQuery = useUsers();
  const presenceQuery = useDashboardPresence();

  const data = useMemo<User[]>(() => {
    const users = usersQuery.data ?? [];
    const presenceList = presenceQuery.data ?? [];
    const presenceById = new Map(
      presenceList.map((entry) => [entry.userId, entry]),
    );

    return users.map((user) => {
      const entry = presenceById.get(user.id);
      if (!entry) return user;
      return {
        ...user,
        presence: entry.presence,
        weeklyHours: entry.weeklyHours,
        lastClock: entry.lastClock,
      };
    });
  }, [usersQuery.data, presenceQuery.data]);

  return {
    data,
    isPending: usersQuery.isPending || presenceQuery.isPending,
    isError: usersQuery.isError || presenceQuery.isError,
  };
}
