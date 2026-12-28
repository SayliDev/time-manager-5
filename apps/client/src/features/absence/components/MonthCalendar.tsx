import { useCallback, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CircleCheckFill, Clock } from '@gravity-ui/icons';
import { Button, cn, Tooltip } from '@heroui/react';
import { formatMonth, monthGrid, shiftMonth } from '@/features/absence/lib/dates';
import { formatDay } from '@/shared/lib/format';
import { isWeekend, toIso } from '@/shared/lib/dates';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const COLS = 7;

function chunk<T>(arr: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < arr.length; i += size) rows.push(arr.slice(i, i + size));
  return rows;
}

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
  const cells = monthGrid(month);
  const rows = chunk(cells, COLS);
  const gridRef = useRef<HTMLTableElement>(null);

  const firstInMonth = cells.findIndex(
    (d) => d.getMonth() === month.getMonth(),
  );
  const [focusIndex, setFocusIndex] = useState(
    firstInMonth >= 0 ? firstInMonth : 0,
  );

  const moveFocus = useCallback(
    (next: number) => {
      if (next < 0 || next >= cells.length) return;
      setFocusIndex(next);
      const grid = gridRef.current;
      if (!grid) return;
      const btn = grid.querySelectorAll<HTMLElement>('[data-cell]')[next];
      btn?.focus();
    },
    [cells.length],
  );

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      let next = focusIndex;
      switch (e.key) {
        case 'ArrowRight':
          next = focusIndex + 1;
          break;
        case 'ArrowLeft':
          next = focusIndex - 1;
          break;
        case 'ArrowDown':
          next = focusIndex + COLS;
          break;
        case 'ArrowUp':
          next = focusIndex - COLS;
          break;
        case 'Home':
          next = focusIndex - (focusIndex % COLS);
          break;
        case 'End':
          next = focusIndex - (focusIndex % COLS) + COLS - 1;
          break;
        case 'PageDown':
          e.preventDefault();
          onMonthChange(shiftMonth(month, 1));
          return;
        case 'PageUp':
          e.preventDefault();
          onMonthChange(shiftMonth(month, -1));
          return;
        default:
          return;
      }
      e.preventDefault();
      moveFocus(next);
    },
    [focusIndex, month, moveFocus, onMonthChange],
  );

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
        <h3
          aria-live='polite'
          className='text-sm font-semibold capitalize text-foreground'
          id={`cal-${label}`}
        >
          {formatMonth(month)}
        </h3>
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

      <table
        aria-label={`${label} — ${formatMonth(month)}`}
        className='w-full border-collapse'
        ref={gridRef}
        role='grid'
        onKeyDown={onKeyDown}
      >
        <thead>
          <tr role='row'>
            {WEEKDAYS.map((day) => (
              <th
                className='pb-1 text-center text-xs font-semibold tracking-wide text-muted uppercase'
                key={day}
                scope='col'
              >
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((week, rowIdx) => (
            <tr key={rowIdx} role='row'>
              {week.map((date, colIdx) => {
                const cellIdx = rowIdx * COLS + colIdx;
                const iso = toIso(date);
                const inMonth = date.getMonth() === month.getMonth();
                const weekend = isWeekend(iso);
                const isPast = iso < today;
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
                  : isPast
                    ? 'Date passée'
                    : weekend
                      ? 'Week-end'
                      : isBlocked
                        ? 'Déjà posé sur l\u2019autre calendrier'
                        : isValidated
                          ? 'Validé'
                          : isPending
                            ? 'En attente'
                            : !isSelected && !canAdd
                              ? 'Pose impossible avec le contrat actuel'
                              : undefined;

                const cell = (
                  <button
                    aria-label={`${formatDay(iso)}${isPending ? ', en attente' : isValidated ? ', validé' : ''}`}
                    aria-pressed={isSelected}
                    className={cn(
                      'relative flex h-10 w-full items-center justify-center rounded-lg text-sm tabular-nums transition-colors',
                      'focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none',
                      !inMonth && 'text-muted/40',
                      inMonth && weekend && 'text-muted',
                      inMonth &&
                        !disabled &&
                        !isSelected &&
                        'hover:bg-default',
                      inMonth && isPast && !isSelected && 'text-muted',
                      isBlocked &&
                        inMonth &&
                        !isSelected &&
                        'bg-default text-muted line-through',
                      isPending && 'bg-blue-600 text-white',
                      isValidated && 'bg-green-700 text-white',
                      iso === today && 'ring-1 ring-focus',
                      disabled ? 'cursor-not-allowed' : 'cursor-pointer',
                    )}
                    aria-disabled={disabled || undefined}
                    data-cell
                    tabIndex={cellIdx === focusIndex ? 0 : -1}
                    type='button'
                    onClick={() => { if (!disabled) onToggle(iso); }}
                  >
                    {date.getDate()}
                    {isPending && (
                      <Clock
                        aria-hidden
                        className='absolute right-1 top-1 size-4 text-white'
                      />
                    )}
                    {isValidated && (
                      <CircleCheckFill
                        aria-hidden
                        className='absolute right-1 top-1 size-4 text-white'
                      />
                    )}
                  </button>
                );

                return (
                  <td key={iso} className='p-1' role='gridcell'>
                    {hint ? (
                      <Tooltip delay={300}>
                        {cell}
                        <Tooltip.Content>{hint}</Tooltip.Content>
                      </Tooltip>
                    ) : cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
