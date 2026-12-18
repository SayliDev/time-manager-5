import {
  Pencil,
  Plus,
  TrashBin,
} from '@gravity-ui/icons';
import {
  Avatar,
  AvatarGroup,
  Button,
  Card,
  Chip,
  Drawer,
  Label,
  Meter,
  Separator,
  Skeleton,
} from '@heroui/react';
import { sileo } from 'sileo';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { fullName, getUser, initials } from '@/data/mock';
import { queryKeys, useTeams } from '@/data/mockQueries';
import {
  createTeam,
  deleteTeam as deleteTeamApi,
  updateTeam as updateTeamApi,
} from '@/features/teams/api/teamsApi';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { useUsers } from '@/features/users/hooks/useUsers';
import { TeamFormModal } from '@/features/teams/components/TeamFormModal';
import type { Team } from '@/features/teams/types';
import { formatDecimal } from '@/shared/lib/format';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { PageHeader } from '@/shared/ui/PageHeader';
import { SkeletonSwap } from '@/shared/ui/SkeletonSwap';
import { PresenceChip } from '@/shared/ui/StatusChips';
import { UserAvatar } from '@/shared/ui/UserAvatar';

const gridClassName =
  'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4 3xl:gap-5 4xl:gap-6';

const newTeamTileClassName =
  'flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border text-muted outline-none transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-soft-foreground focus-visible:ring-2 focus-visible:ring-focus';

const departmentColors = ['accent', 'success', 'warning', 'default'] as const;

// shortcut: four theme colors, red stays reserved for delete, add a hue palette when a fifth department needs its own color
function departmentColor(name: string, names: readonly string[]) {
  const index = names.indexOf(name);
  return departmentColors[(index < 0 ? 0 : index) % departmentColors.length];
}

export function TeamsPage() {
  const [formOpen, setFormOpen] = useState(false);
  const [editTeam, setEditTeam] = useState<Team | null>(null);
  const [viewTeam, setViewTeam] = useState<Team | null>(null);
  const [deleteTeam, setDeleteTeam] = useState<Team | null>(null);

  const { data: teams = [], isPending: teamsLoading } = useTeams();
  const { data: currentUser } = useCurrentUser();
  const { data: users = [] } = useUsers();
  const queryClient = useQueryClient();
  const findUser = (id: string | undefined) =>
    users.find((user) => user.id === id) ?? getUser(id);
  const departmentNames = [
    ...new Set(teams.map((team) => team.departmentName).filter(Boolean)),
  ].sort();

  const openCreate = () => {
    setEditTeam(null);
    setFormOpen(true);
  };
  const openEdit = (team: Team) => {
    setViewTeam(null);
    setEditTeam(team);
    setFormOpen(true);
  };

  const viewManagerIds =
    viewTeam == null
      ? []
      : viewTeam.managerIds.length > 0
        ? viewTeam.managerIds
        : [viewTeam.managerId];
  const viewManagers = viewManagerIds
    .map((id) => findUser(id))
    .filter((user) => user !== undefined);

  return (
    <>
      <PageHeader
        description='Organisez vos collaborateurs en équipes et suivez leur charge de travail.'
        title='Équipes'
      />

      <SkeletonSwap
        isLoading={teamsLoading}
        skeleton={
          <div className={gridClassName}>
            {Array.from({ length: 3 }, (_, i) => (
              <TeamCardSkeleton key={i} />
            ))}
            {currentUser?.role === 'manager' ? (
              <div className={newTeamTileClassName}>
                <NewTeamTileContent />
              </div>
            ) : null}
          </div>
        }
      >
        <section className={gridClassName}>
          {teams.map((team) => {
            const managerIds =
              team.managerIds.length > 0 ? team.managerIds : [team.managerId];
            const teamManagers = managerIds
              .map((id) => findUser(id))
              .filter((user) => user !== undefined);
            const members = team.memberIds
              .map((id) => findUser(id))
              .filter((u) => u !== undefined);
            return (
              <Card className='relative gap-4' key={team.id}>
                <button
                  aria-label={`Voir les détails de ${team.name}`}
                  className='absolute inset-0 cursor-pointer rounded-3xl outline-none transition-shadow hover:ring-2 hover:ring-accent focus-visible:ring-2 focus-visible:ring-focus'
                  type='button'
                  onClick={() => setViewTeam(team)}
                />
                <Card.Header className='flex-row items-start justify-between gap-3'>
                  <div className='flex min-w-0 flex-col items-start gap-2'>
                    {team.departmentName ? (
                      <Chip
                        className='max-w-full'
                        color={departmentColor(team.departmentName, departmentNames)}
                        size='lg'
                        variant='soft'
                      >
                        <Chip.Label className='truncate'>
                          {team.departmentName}
                        </Chip.Label>
                      </Chip>
                    ) : null}
                    <Card.Title className='truncate'>{team.name}</Card.Title>
                  </div>
                  <Button
                    isIconOnly
                    aria-label={`Supprimer ${team.name}`}
                    className='relative z-10'
                    size='sm'
                    variant='ghost'
                    onPress={() => setDeleteTeam(team)}
                  >
                    <TrashBin className='text-danger' />
                  </Button>
                </Card.Header>

                <Card.Content className='flex flex-col gap-4'>
                  <div className='flex items-center justify-between'>
                    <AvatarGroup>
                      {members.slice(0, 4).map((u) => (
                        <Avatar aria-label={fullName(u)} key={u.id} size='sm'>
                          <Avatar.Fallback>{initials(u)}</Avatar.Fallback>
                        </Avatar>
                      ))}
                      {members.length > 4 ? (
                        <AvatarGroup.Count>
                          +{members.length - 4}
                        </AvatarGroup.Count>
                      ) : null}
                    </AvatarGroup>
                    <Chip size='sm' variant='soft'>
                      <Chip.Label>
                        {team.memberIds.length} membre
                        {team.memberIds.length > 1 ? 's' : ''}
                      </Chip.Label>
                    </Chip>
                  </div>

                  <Meter
                    aria-label={`Heures moyennes de ${team.name}`}
                    color={team.avgWeeklyHours < 32 ? 'warning' : 'accent'}
                    maxValue={40}
                    value={team.avgWeeklyHours}
                  >
                    <div className='flex items-center justify-between text-sm'>
                      <Label>Heures moy. / semaine</Label>
                      <span className='tabular font-medium'>
                        {formatDecimal(team.avgWeeklyHours)} h
                      </span>
                    </div>
                    <Meter.Track>
                      <Meter.Fill />
                    </Meter.Track>
                  </Meter>

                  <Meter
                    aria-label={`Taux d'absence de ${team.name}`}
                    color={100 - team.attendanceRate > 15 ? 'warning' : 'success'}
                    value={100 - team.attendanceRate}
                  >
                    <div className='flex items-center justify-between text-sm'>
                      <Label>Taux d'absence</Label>
                      <span className='tabular font-medium'>
                        {100 - team.attendanceRate} %
                      </span>
                    </div>
                    <Meter.Track>
                      <Meter.Fill />
                    </Meter.Track>
                  </Meter>
                </Card.Content>

                <Separator />

                <Card.Footer className='justify-between'>
                  {teamManagers.length > 0 ? (
                    <div className='flex min-w-0 items-center gap-2 text-sm'>
                      <div className='flex -space-x-2'>
                        {teamManagers.slice(0, 3).map((user) => (
                          <UserAvatar
                            className='ring-2 ring-surface'
                            key={user.id}
                            size='sm'
                            user={user}
                          />
                        ))}
                      </div>
                      <div className='min-w-0 leading-tight'>
                        <p className='text-xs text-muted'>
                          {teamManagers.length > 1 ? 'Managers' : 'Manager'}
                        </p>
                        <p className='truncate font-medium'>
                          {teamManagers.map((user) => fullName(user)).join(', ')}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </Card.Footer>
              </Card>
            );
          })}

          {currentUser?.role === 'manager' ? (
            <button
              className={newTeamTileClassName}
              type='button'
              onClick={openCreate}
            >
              <NewTeamTileContent />
            </button>
          ) : null}
        </section>
      </SkeletonSwap>

      <Drawer.Backdrop
        isOpen={viewTeam !== null}
        variant='blur'
        onOpenChange={(open) => !open && setViewTeam(null)}
      >
        <Drawer.Content placement='right'>
          <Drawer.Dialog
            aria-label='Détail de l’équipe'
            className='w-full max-w-[440px]'
          >
            <Drawer.CloseTrigger />
            {viewTeam ? (
              <>
                <Drawer.Header>
                  <Drawer.Heading>{viewTeam.name}</Drawer.Heading>
                  <p className='text-sm text-muted'>{viewTeam.description}</p>
                </Drawer.Header>
                <Drawer.Body className='flex flex-col gap-5'>
                  {viewManagers.length > 0 ? (
                    <div>
                      <h3 className='mb-2 text-sm font-semibold'>
                        {viewManagers.length > 1 ? 'Managers' : 'Manager'} (
                        {viewManagers.length})
                      </h3>
                      <ul className='flex flex-col gap-2'>
                        {viewManagers.map((user) => (
                          <li
                            className='flex items-center gap-3 rounded-lg bg-default p-3'
                            key={user.id}
                          >
                            <UserAvatar user={user} />
                            <p className='text-sm font-medium'>{fullName(user)}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div>
                    <h3 className='mb-2 text-sm font-semibold'>
                      Membres ({viewTeam.memberIds.length})
                    </h3>
                    <ul className='flex flex-col divide-y divide-separator'>
                      {viewTeam.memberIds.map((id) => {
                        const u = findUser(id);
                        if (!u) return null;
                        return (
                          <li
                            className='flex items-center justify-between gap-3 py-3'
                            key={id}
                          >
                            <div className='flex min-w-0 items-center gap-3'>
                              <UserAvatar size='sm' user={u} />
                              <div className='min-w-0'>
                                <p className='truncate text-sm font-medium'>
                                  {fullName(u)}
                                </p>
                                <p className='tabular text-xs text-muted'>
                                  {formatDecimal(u.weeklyHours ?? 0)} h cette
                                  semaine
                                </p>
                              </div>
                            </div>
                            {u.presence ? (
                              <PresenceChip status={u.presence} />
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </Drawer.Body>
                <Drawer.Footer>
                  <Button slot='close' variant='tertiary'>
                    Fermer
                  </Button>
                  <Button onPress={() => openEdit(viewTeam)}>
                    <Pencil />
                    Modifier l’équipe
                  </Button>
                </Drawer.Footer>
              </>
            ) : null}
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>

      <TeamFormModal
        isOpen={formOpen}
        key={editTeam?.id ?? 'new'}
        team={editTeam}
        onCreate={async (input) => {
          const createdTeam = await createTeam(input);
          queryClient.setQueryData<Team[]>(queryKeys.teams, (current = []) => [
            ...current,
            createdTeam,
          ]);
          await queryClient.invalidateQueries({ queryKey: queryKeys.teams });
        }}
        onUpdate={async (teamId, input) => {
          await updateTeamApi(teamId, input);
          await queryClient.invalidateQueries({ queryKey: queryKeys.teams });
        }}
        onOpenChange={setFormOpen}
      />
      <ConfirmDialog
        confirmLabel='Supprimer l’équipe'
        description={
          <>
            L’équipe <strong>{deleteTeam?.name}</strong> sera supprimée. Ses
            membres ne seront pas supprimés : ils seront simplement détachés de
            l’équipe.
          </>
        }
        isOpen={deleteTeam !== null}
        title='Supprimer cette équipe ?'
        onConfirm={async () => {
          if (!deleteTeam) return;
          try {
            await deleteTeamApi(deleteTeam.id);
            queryClient.setQueryData<Team[]>(queryKeys.teams, (current = []) =>
              current.filter((team) => team.id !== deleteTeam.id),
            );
            await queryClient.invalidateQueries({ queryKey: queryKeys.teams });
            sileo.success({
              title: 'Équipe supprimée',
              description: `« ${deleteTeam.name} » a été supprimée.`,
            });
          } catch (error) {
            sileo.error({
              title: 'Suppression impossible',
              description:
                error instanceof Error
                  ? error.message
                  : 'Une erreur est survenue.',
            });
          }
        }}
        onOpenChange={(open) => !open && setDeleteTeam(null)}
      />
    </>
  );
}

function NewTeamTileContent() {
  return (
    <>
      <span className='flex size-11 items-center justify-center rounded-full bg-default'>
        <Plus className='size-5' />
      </span>
      <span className='text-sm font-medium'>Nouvelle équipe</span>
    </>
  );
}

function TeamCardSkeleton() {
  return (
    <Card className='gap-4'>
      <Card.Header className='flex-row items-start justify-between gap-3'>
        <div className='flex min-w-0 flex-1 flex-col items-start gap-2'>
          <Skeleton className='h-8 w-32 rounded-full' />
          <Skeleton className='h-5 w-36 rounded-md' />
        </div>
        <Skeleton className='size-8 shrink-0 rounded-lg' />
      </Card.Header>

      <Card.Content className='flex flex-col gap-4'>
        <div className='flex items-center justify-between'>
          <div className='flex -space-x-2'>
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton
                className='size-8 rounded-2xl ring-2 ring-surface'
                key={i}
              />
            ))}
          </div>
          <Skeleton className='h-5 w-20 rounded-2xl' />
        </div>

        {['w-32', 'w-28'].map((width) => (
          <div className='flex flex-col gap-2' key={width}>
            <div className='flex h-5 items-center justify-between'>
              <Skeleton className={`h-3.5 rounded-md ${width}`} />
              <Skeleton className='h-3.5 w-12 rounded-md' />
            </div>
            <Skeleton className='h-2 w-full rounded-sm' />
          </div>
        ))}
      </Card.Content>

      <Separator />

      <Card.Footer className='justify-between'>
        <div className='flex items-center gap-2'>
          <Skeleton className='size-8 rounded-2xl' />
          <div className='flex flex-col gap-1.5'>
            <Skeleton className='h-3 w-14 rounded-md' />
            <Skeleton className='h-3.5 w-24 rounded-md' />
          </div>
        </div>
      </Card.Footer>
    </Card>
  );
}
