import { Check, Clock } from '@gravity-ui/icons';
import { Card, Chip, Label, ProgressBar, Skeleton } from '@heroui/react';
import { MousePointer } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { MonthCalendar } from '@/features/absence/components/MonthCalendar';
import { SkeletonSwap } from '@/shared/ui/SkeletonSwap';

interface WeekUsage {
  id: string;
  label: string;
  used: number;
  quota: number;
}

interface QuotaCalendarProps {
  title: string;
  icon?: ReactNode;
  description: string;
  month: Date;
  onMonthChange: (month: Date) => void;
  pending: ReadonlySet<string>;
  validated: ReadonlySet<string>;
  blocked: ReadonlySet<string>;
  used: number;
  quota: number;
  unit: string;
  canAdd: boolean;
  notice?: string;
  centeredNotice?: string;
  isLoading: boolean;
  pendingDate: string | null;
  weeks?: WeekUsage[];
  onToggle: (iso: string) => void;
}

const MONTHS_FR = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

export function QuotaCalendar({
  title,
  icon,
  description,
  month,
  onMonthChange,
  pending,
  validated,
  blocked,
  used,
  quota,
  unit,
  canAdd,
  notice,
  centeredNotice,
  isLoading,
  pendingDate,
  weeks,
  onToggle,
}: QuotaCalendarProps) {
  const progress = quota > 0 ? Math.min(100, (used / quota) * 100) : 0;
  const year = month.getFullYear();
  const monthCounts = useMemo(() => {
    return MONTHS_FR.map((_, i) => {
      const prefix = `${year}-${String(i + 1).padStart(2, '0')}`;
      let count = 0;
      for (const d of pending) if (d.startsWith(prefix)) count++;
      for (const d of validated) if (d.startsWith(prefix)) count++;
      return count;
    });
  }, [year, pending, validated]);

  return (
    <Card className='flex h-full flex-col'>
      <Card.Header>
        <div className='flex items-start justify-between gap-3'>
          <div>
            <h2 className='flex items-center gap-2 text-base font-semibold text-foreground'>
              {icon}
              {title}
            </h2>
            <p className='mt-1 text-sm text-muted'>{description}</p>
          </div>
          <Chip
            color={isLoading || canAdd ? 'accent' : 'default'}
            size='sm'
            variant='soft'
          >
            {!isLoading && canAdd ? (
              <MousePointer aria-hidden className='size-3' />
            ) : null}
            <Chip.Label>
              {isLoading ? 'Chargement' : canAdd ? 'Ouvert' : 'Bloqué'}
            </Chip.Label>
          </Chip>
        </div>
      </Card.Header>
      <Card.Content className='flex flex-1 flex-col gap-4'>
        {centeredNotice && !isLoading ? (
          <div className='flex min-h-72 flex-1 items-center justify-center px-6 text-center'>
            <p className='max-w-xs text-sm text-muted'>{centeredNotice}</p>
          </div>
        ) : (
        <SkeletonSwap
          isLoading={isLoading}
          skeleton={
            <div className='flex flex-col gap-4'>
              <Skeleton className='h-10 w-full rounded-lg' />
              <Skeleton className='h-72 w-full rounded-xl' />
            </div>
          }
        >
            <>
              <ProgressBar aria-label={title} value={progress}>
                <div className='flex items-baseline justify-between gap-3'>
                  <Label>{unit}</Label>
                  <span aria-live='polite' className='text-sm text-muted tabular-nums' role='status'>
                    <strong className='text-base font-semibold text-foreground'>
                      {used}
                    </strong>{' '}
                    / {quota}
                  </span>
                </div>
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
              </ProgressBar>

              {notice ? <p className='text-sm text-muted'>{notice}</p> : null}

              <div className='flex flex-wrap gap-2'>
                <Chip color='accent' size='sm' variant='soft'>
                  <Clock aria-hidden className='size-3' />
                  <Chip.Label>En attente</Chip.Label>
                </Chip>
                <Chip color='success' size='sm' variant='soft'>
                  <Check aria-hidden className='size-3' />
                  <Chip.Label>Validé</Chip.Label>
                </Chip>
              </div>

              <MonthCalendar
                blocked={blocked}
                canAdd={canAdd}
                label={title}
                month={month}
                pending={pending}
                pendingDate={pendingDate}
                validated={validated}
                onMonthChange={onMonthChange}
                onToggle={onToggle}
              />

              <nav aria-label={`Vue annuelle ${year}`} className='flex gap-0.5'>
                {MONTHS_FR.map((label, i) => {
                  const active = month.getMonth() === i;
                  const count = monthCounts[i];
                  return (
                    <button
                      key={i}
                      aria-current={active ? 'true' : undefined}
                      className={`flex flex-1 flex-col items-center rounded px-0.5 py-1 text-[10px] leading-tight transition-colors ${
                        active
                          ? 'bg-accent/15 font-semibold text-accent'
                          : 'text-muted hover:bg-default/40'
                      }`}
                      onClick={() => onMonthChange(new Date(year, i, 1))}
                    >
                      <span>{label}</span>
                      {count > 0 ? (
                        <span className='mt-0.5 text-[9px] tabular-nums'>{count}</span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>

              {weeks && weeks.length > 0 ? (
                <ul className='flex flex-col gap-1.5'>
                  {weeks.map((week) => (
                    <li
                      className='flex items-center justify-between text-xs text-muted'
                      key={week.id}
                    >
                      <span>{week.label}</span>
                      <span
                        className={
                          week.used > week.quota
                            ? 'font-semibold text-danger tabular-nums'
                            : 'tabular-nums'
                        }
                      >
                        {week.used}/{week.quota}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
        </SkeletonSwap>
        )}
      </Card.Content>
    </Card>
  );
}
