import { Card, Skeleton } from '@heroui/react';
import { useMemo } from 'react';
import { useDashboardActivity } from '@/features/dashboard/hooks/useDashboardActivity';
import { useUsers } from '@/features/users/hooks/useUsers';
import { fullName } from '@/features/users/lib/names';
import { SkeletonSwap } from '@/shared/ui/SkeletonSwap';
import { UserAvatar } from '@/shared/ui/UserAvatar';

const LINE_WIDTHS = ['w-4/5', 'w-3/5', 'w-11/12', 'w-2/3', 'w-3/4', 'w-1/2'];

export function RecentActivityCard() {
  const { data: activity = [], isPending: activityLoading } =
    useDashboardActivity();
  const { data: users = [], isPending: usersLoading } = useUsers();

  const usersById = useMemo(
    () => new Map(users.map((user) => [user.id, user])),
    [users],
  );

  const visibleItems = useMemo(
    () =>
      activity.flatMap((item) => {
        const user = usersById.get(item.userId);
        return user ? [{ item, user }] : [];
      }),
    [activity, usersById],
  );

  const isLoading = activityLoading || usersLoading;

  return (
    <Card>
      <Card.Header>
        <Card.Title>Activité récente</Card.Title>
        <Card.Description>Derniers pointages et alertes</Card.Description>
      </Card.Header>
      <Card.Content>
        <SkeletonSwap
          isLoading={isLoading}
          skeleton={
            <ol className='flex flex-col gap-4'>
              {LINE_WIDTHS.map((width, i) => (
                <li className='flex items-start gap-3' key={i}>
                  <Skeleton className='size-8 shrink-0 rounded-2xl' />
                  <div className='flex min-w-0 flex-1 flex-col gap-2 pt-1'>
                    <Skeleton className={`h-3.5 rounded-md ${width}`} />
                    <Skeleton className='h-3 w-12 rounded-md' />
                  </div>
                </li>
              ))}
            </ol>
          }
        >
          {visibleItems.length > 0 ? (
            <ol className='flex flex-col gap-4'>
              {visibleItems.map(({ item, user }) => {
                const tone =
                  item.type === 'alert'
                    ? 'text-warning'
                    : item.type === 'departure'
                      ? 'text-muted'
                      : 'text-success';
                return (
                  <li className='flex items-start gap-3' key={item.id}>
                    <UserAvatar size='sm' user={user} />
                    <div className='min-w-0 flex-1'>
                      <p className='text-sm'>
                        <span className='font-medium'>{fullName(user)}</span>{' '}
                        <span className='text-muted'>{item.label}</span>
                      </p>
                      <p className={`tabular mt-0.5 text-xs ${tone}`}>
                        {item.time}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className='py-6 text-center text-sm text-muted'>
              Aucune activité récente.
            </p>
          )}
        </SkeletonSwap>
      </Card.Content>
    </Card>
  );
}
