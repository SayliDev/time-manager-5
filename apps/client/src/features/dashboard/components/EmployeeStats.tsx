import { Calendar, Clock } from '@gravity-ui/icons';
import { WeeklyGoalCard } from '@/features/dashboard/components/WeeklyGoalCard';
import { formatDecimal, formatHours } from '@/shared/lib/format';
import { SkeletonSwap } from '@/shared/ui/SkeletonSwap';
import { StatCard, StatCardSkeleton } from '@/shared/ui/StatCard';

interface EmployeeStatsProps {
  since: string;
  today: number;
  dailyTarget: number | null;
  weekly: number;
  weeklyTarget: number | null;
  delta: number | undefined;
  isLoading: boolean;
}

export function EmployeeStats({
  since,
  today,
  dailyTarget,
  weekly,
  weeklyTarget,
  delta,
  isLoading,
}: EmployeeStatsProps) {
  return (
    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2 3xl:gap-5 4xl:gap-6'>
      <StatCard
        hint={[
          since ? `depuis ${since}` : null,
          dailyTarget !== null ? `objectif ${formatDecimal(dailyTarget)} h` : null,
        ].filter(Boolean).join(' · ') || undefined}
        icon={Clock}
        label='Aujourd’hui'
        tone='accent'
        value={formatHours(today)}
      />
      <SkeletonSwap
        isLoading={isLoading}
        skeleton={<StatCardSkeleton withDelta />}
      >
        <StatCard
          delta={delta}
          hint={[
            delta !== undefined ? 'vs semaine dernière' : null,
            weeklyTarget !== null ? `objectif ${formatDecimal(weeklyTarget)} h` : null,
          ].filter(Boolean).join(' · ') || undefined}
          icon={Calendar}
          label='Cette semaine'
          tone='success'
          unit='h'
          value={formatDecimal(weekly)}
        />
      </SkeletonSwap>
      <WeeklyGoalCard weekly={weekly} weeklyTarget={weeklyTarget} />
    </div>
  );
}
