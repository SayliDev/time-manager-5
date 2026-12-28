import { Check, CircleFill, Hourglass } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { EntryStatus, WorkMode } from '@/features/time/types';
import { roleLabels } from '@/features/users/lib/names';
import type { PresenceStatus, Role } from '@/features/users/types';

type ChipColor = 'default' | 'accent' | 'success' | 'warning' | 'danger';

const presenceMap: Record<PresenceStatus, { label: string; color: ChipColor }> =
  {
    present: { label: 'Présent', color: 'success' },
    remote: { label: 'Télétravail', color: 'accent' },
    late: { label: 'En retard', color: 'warning' },
    pending: { label: 'En attente', color: 'default' },
    absent: { label: 'Absent', color: 'danger' },
    off: { label: 'Congé', color: 'default' },
  };

export function PresenceChip({ status }: { status: PresenceStatus }) {
  const { label, color } = presenceMap[status];
  return (
    <Chip color={color} size='sm' variant='soft'>
      <CircleFill width={6} />
      <Chip.Label>{label}</Chip.Label>
    </Chip>
  );
}

const validationMap: Record<'validated' | 'pending', { label: string; color: ChipColor }> = {
  validated: { label: 'Validé', color: 'success' },
  pending: { label: 'En attente', color: 'accent' },
};

export function ValidationChip({ validated }: { validated: boolean }) {
  const { label, color } = validationMap[validated ? 'validated' : 'pending'];
  return (
    <Chip color={color} size='sm' variant='soft'>
      {validated ? (
        <Check aria-hidden className='size-3' />
      ) : (
        <Hourglass aria-hidden className='size-3' />
      )}
      <Chip.Label>{label}</Chip.Label>
    </Chip>
  );
}

const entryMap: Record<EntryStatus, { label: string; color: ChipColor }> = {
  ok: { label: 'Conforme', color: 'success' },
  late: { label: 'Retard', color: 'warning' },
  overtime: { label: 'Heures sup.', color: 'accent' },
  missing: { label: 'Départ manquant', color: 'danger' },
  ongoing: { label: 'En cours', color: 'success' },
};

export function EntryStatusChip({ status }: { status: EntryStatus }) {
  const { label, color } = entryMap[status];
  return (
    <Chip color={color} size='sm' variant='soft'>
      <Chip.Label>{label}</Chip.Label>
    </Chip>
  );
}

const workModeMap: Record<WorkMode, { label: string; color: ChipColor }> = {
  onsite: { label: 'Présentiel', color: 'accent' },
  remote: { label: 'Télétravail', color: 'success' },
};

export function WorkModeChip({ mode }: { mode: WorkMode }) {
  const { label, color } = workModeMap[mode];
  return (
    <Chip color={color} size='sm' variant='soft'>
      <Chip.Label>{label}</Chip.Label>
    </Chip>
  );
}

const roleColors: Record<Role, ChipColor> = {
  admin: 'warning',
  manager: 'accent',
  employee: 'default',
};

export function RoleChip({ role }: { role: Role }) {
  return (
    <Chip color={roleColors[role]} size='sm' variant='soft'>
      <Chip.Label>{roleLabels[role]}</Chip.Label>
    </Chip>
  );
}
