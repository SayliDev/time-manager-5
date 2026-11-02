import { ChartSkeleton } from '@/shared/charts/ChartSkeleton';
import { HoursBarChart } from '@/shared/charts/HoursBarChart';
import { SkeletonSwap } from '@/shared/ui/SkeletonSwap';
import { Card } from '@heroui/react';
import { formatDecimal } from '@/shared/lib/format';
import { useDaily } from '../hooks/useDaily';
import { getWorkWeek } from '../lib/week';

interface MyWeekHoursCardProps {
  userId: string | undefined;
  weeklyTarget: number | null;
}

export function MyWeekHoursCard({ userId, weeklyTarget }: MyWeekHoursCardProps) {
  const dailyTarget = weeklyTarget !== null && weeklyTarget > 0
    ? weeklyTarget / 5
    : undefined;
  const { from, to } = getWorkWeek(new Date());
  const { data, isPending } = useDaily(userId, from, to);

  return (
    <Card>
      <Card.Header>
        <div className='flex items-center justify-between gap-2'>
          <Card.Title>Mes heures de la semaine</Card.Title>
        </div>
        <Card.Description>
          {dailyTarget !== undefined
            ? `Par jour · objectif ${formatDecimal(dailyTarget)} h (sur 5 jours)`
            : 'Par jour · aucun objectif contractuel défini'}
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <SkeletonSwap
          isLoading={isPending}
          skeleton={<ChartSkeleton bars={5} height={220} />}
        >
          <HoursBarChart data={data ?? []} height={220} target={dailyTarget} />
        </SkeletonSwap>
      </Card.Content>
    </Card>
  );
}
