import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, cn } from '@heroui/react';
import {
  formatDay,
  formatMonth,
  isWeekend,
  monthGrid,
  shiftMonth,
  toIso,
} from '@/features/absence/lib/dates';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

interface MonthCalendarProps {
  label: string;
  month: Date;
  pending: ReadonlySet<string>;
  validated: ReadonlySet<string>;
  blocked: ReadonlySet<string>;
  canAdd: boolean;
  pendingDate: string | null;
  onMonthChange: (month: Date) => void;
  onToggle: (iso: string) => void;
}

export function MonthCalendar({
  label,
  month,
  pending,
  validated,
  blocked,
  canAdd,
  pendingDate,
  onMonthChange,
  onToggle,
}: MonthCalendarProps) {
  const today = toIso(new Date());

  return (
    <div>
      <div className='mb-3 flex items-center justify-between gap-2'>
        <Button
          isIconOnly
          aria-label='Mois précédent'
          size='sm'
          variant='ghost'
          onPress={() => onMonthChange(shiftMonth(month, -1))}
        >
          <ChevronLeft className='size-4' />
        </Button>
        <p className='text-sm font-semibold capitalize text-foreground'>
          {formatMonth(month)}
        </p>
        <Button
          isIconOnly
          aria-label='Mois suivant'
          size='sm'
          variant='ghost'
          onPress={() => onMonthChange(shiftMonth(month, 1))}
        >
          <ChevronRight className='size-4' />
        </Button>
      </div>

      <div className='grid grid-cols-7 gap-1'>
        {WEEKDAYS.map((day) => (
          <div
            className='pb-1 text-center text-[11px] font-semibold tracking-wide text-muted uppercase'
            key={day}
          >
            {day}
          </div>
        ))}
        {monthGrid(month).map((date) => {
          const iso = toIso(date);
          const inMonth = date.getMonth() === month.getMonth();
          const weekend = isWeekend(iso);
          const isPending = pending.has(iso);
          const isValidated = validated.has(iso);
          const isSelected = isPending || isValidated;
          const isBlocked = blocked.has(iso);
          const disabled =
            !inMonth ||
            pendingDate === iso ||
            (!isSelected && (weekend || isBlocked || !canAdd));
          const hint = !inMonth
            ? undefined
            : weekend
              ? 'Week-end'
              : isBlocked
                ? 'Déjà posé sur l’autre calendrier'
                : isValidated
              ? 'Validé'
              : isPending
                ? 'En attente'
                : !isSelected && !canAdd
                  ? 'Pose impossible avec le contrat actuel'
                  : undefined;

          return (
            <button
              aria-label={formatDay(iso)}
              aria-pressed={isSelected}
              className={cn(
                'flex h-10 items-center justify-center rounded-lg text-sm tabular-nums transition-colors',
                'focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none',
                !inMonth && 'text-muted/40',
                inMonth && weekend && 'text-muted',
                inMonth &&
                  !weekend &&
                  !isSelected &&
                  !isBlocked &&
                  canAdd &&
                  'hover:bg-default',
                isBlocked &&
                  inMonth &&
                  !isSelected &&
                  'bg-default text-muted line-through',
                isPending && 'bg-blue-600 text-white',
                isValidated && 'bg-green-600 text-white',
                iso === today && 'ring-1 ring-focus',
                disabled ? 'cursor-not-allowed' : 'cursor-pointer',
              )}
              disabled={disabled}
              key={iso}
              title={hint}
              type='button'
              onClick={() => onToggle(iso)}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
      <p className='sr-only'>{label}</p>
    </div>
  );
}
