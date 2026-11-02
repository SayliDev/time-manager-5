import { Card, Label, ProgressBar } from '@heroui/react';
import { formatDecimal } from '@/shared/lib/format';

interface OvertimeCardProps {
  overtime: number | undefined;
  threshold: number | undefined;
  isError: boolean;
}

export function OvertimeCard({
  overtime, threshold, isError,
}: OvertimeCardProps) {
  const hasValues = overtime !== undefined && threshold !== undefined && !isError;
  const progress = hasValues
    ? threshold === 0 ? 100 : Math.min(100, Math.max(0, overtime / threshold * 100))
    : 0;

  return (
    <Card className='gap-3'>
      <Label>Heures sup.</Label>
      <p className='tabular text-3xl font-semibold tracking-tight'>
        {!isError && overtime !== undefined ? formatDecimal(overtime) : '—'}
        <span className='ml-1 text-lg font-medium text-muted'>h</span>
      </p>
      <ProgressBar
        aria-label='Heures supplémentaires par rapport au seuil autorisé'
        color={hasValues && overtime > threshold ? 'warning' : 'accent'}
        value={progress}
      >
        <div className='flex flex-wrap items-baseline justify-between gap-1 text-xs text-muted'>
          <span>Heures sup. / seuil autorisé</span>
          <span className='tabular'>
            {hasValues ? `${formatDecimal(overtime)} / ${formatDecimal(threshold)} h` : '—'}
          </span>
        </div>
        <ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track>
      </ProgressBar>
    </Card>
  );
}
