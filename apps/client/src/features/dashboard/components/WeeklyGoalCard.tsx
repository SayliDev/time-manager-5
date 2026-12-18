import { CircleInfo } from '@gravity-ui/icons';
import { Card, Label, ProgressBar } from '@heroui/react';
import { formatDecimal } from '@/shared/lib/format';

interface WeeklyGoalCardProps {
  weekly: number;
  weeklyTarget: number | null;
}

export function WeeklyGoalCard({ weekly, weeklyTarget }: WeeklyGoalCardProps) {
  const hasTarget = weeklyTarget !== null && weeklyTarget > 0;
  const remaining = hasTarget ? Math.max(0, weeklyTarget - weekly) : 0;
  const progress = hasTarget ? Math.min(100, (weekly / weeklyTarget) * 100) : 0;

  return (
    <Card className='gap-3 sm:col-span-2'>
      <ProgressBar aria-label='Progression hebdomadaire' value={progress}>
        <div className='flex items-baseline justify-between'>
          <div className='flex items-center gap-2'>
            <Label>Objectif hebdomadaire</Label>
          </div>
          <span className='tabular text-sm text-muted'>
            <strong className='text-base font-semibold text-foreground'>
              {formatDecimal(weekly)} h
            </strong>{' '}
            / {hasTarget ? `${formatDecimal(weeklyTarget)} h` : '—'}
          </span>
        </div>
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
      <p className='flex items-center gap-1.5 text-xs text-muted'>
        <CircleInfo className='size-3.5' />
        {!hasTarget
          ? 'Aucun objectif contractuel défini.'
          : remaining > 0
          ? `Il vous reste ${formatDecimal(remaining)} h pour atteindre votre objectif.`
          : 'Objectif de la semaine atteint.'}
      </p>
    </Card>
  );
}
