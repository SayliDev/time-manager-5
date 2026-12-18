import { Chip } from '@heroui/react';

interface ChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    value?: number | string;
    name?: string;
    color?: string;
    dataKey?: string | number;
    payload?: { date?: string; status?: string; sessionTime?: string; lateMinutes?: number | null; delayHours?: number; extraHours?: number };
  }>;
  label?: string | number;
  unit?: string;
  showStatus?: boolean;
}

const SERIES_LABELS: Record<string, string> = {
  hours: 'Total',
  delayHours: 'Retard (non travaillé)',
  regularHours: 'Heures normales',
  regularOnsite: 'Présentiel · heures normales',
  regularRemote: 'Télétravail · heures normales',
  extraHours: 'Au-delà de l’objectif quotidien',
  onsite: 'Présentiel',
  remote: 'Télétravail',
};

export function ChartTooltip({
  active,
  payload,
  label,
  unit = 'h',
  showStatus = false,
}: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const day = payload[0]?.payload;
  const hasDelay = (day?.lateMinutes ?? 0) > 0 || (day?.delayHours ?? 0) > 0 || day?.status === 'late';
  const hasOvertime = (day?.extraHours ?? 0) > 0 || day?.status === 'overtime';

  return (
    <div className='rounded-lg border border-border bg-overlay px-3 py-2 text-xs shadow-overlay'>
      <p className='text-muted'>{showStatus ? payload[0]?.payload?.date ?? label : label}</p>
      {showStatus && payload[0]?.payload?.sessionTime ? <p className='mt-1 text-muted'>{payload[0].payload.sessionTime}</p> : null}
      {showStatus && (hasDelay || hasOvertime) ? (
        <div className='mt-1.5 flex flex-wrap gap-1.5'>
          {hasDelay ? (
            <Chip color='warning' size='sm' variant='soft'>
              <Chip.Label>Retard</Chip.Label>
            </Chip>
          ) : null}
          {hasOvertime ? (
            <Chip color='danger' size='sm' variant='soft'>
              <Chip.Label>Heures supplémentaires</Chip.Label>
            </Chip>
          ) : null}
        </div>
      ) : null}
      <ul className='mt-1.5 flex flex-col gap-1'>
        {payload.filter((entry) => entry.value !== undefined && Number(entry.value) !== 0).map((entry) => {
          const key = String(entry.dataKey ?? entry.name ?? '');
          const name = SERIES_LABELS[key] ?? entry.name ?? key;
          return (
            <li
              className='flex items-center justify-between gap-4'
              key={key}
            >
              <span className='flex items-center gap-1.5 text-muted'>
                <span
                  aria-hidden
                  className='size-2 shrink-0 rounded-full'
                  style={{ background: entry.color }}
                />
                {name}
              </span>
              <span className='tabular font-semibold text-foreground'>
                {key === 'delayHours' && typeof entry.value === 'number'
                  ? Math.round(entry.value * 60)
                  : typeof entry.value === 'number' ? Math.round(entry.value * 100) / 100 : entry.value}
                <span className='ml-0.5 font-normal text-muted'>{key === 'delayHours' ? 'min' : unit}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
