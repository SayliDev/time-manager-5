import { Clock, Persons, Pulse, TriangleExclamation } from '@gravity-ui/icons';
import { useDashboardKpis } from '@/features/dashboard/hooks/useDashboardKpis';
import type { DashboardPeriod } from '@/features/dashboard/types';
import { isManagerRole } from '@/features/users/lib/names';
import type { User } from '@/features/users/types';
import { SkeletonSwap } from '@/shared/ui/SkeletonSwap';
import { StatCard, StatCardSkeleton } from '@/shared/ui/StatCard';

interface DashboardKpisProps {
  period: DashboardPeriod;
  users: User[];
  isLoading?: boolean;
}

const gridClassName =
  'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-5 4xl:gap-6';

export function DashboardKpis({
  period,
  users,
  isLoading = false,
}: DashboardKpisProps) {
  const kpis = useDashboardKpis(period);

  const attendance = kpis.data?.attendance;
  const avgHours = kpis.data?.avgHours;
  const alerts = kpis.data?.alerts ?? 0;
  const managers = users.filter((u) => isManagerRole(u.role)).length;

  const loading = isLoading || kpis.isPending || !attendance || !avgHours;

  return (
    <section aria-busy={kpis.isPlaceholderData} aria-label='Indicateurs clés'>
      <SkeletonSwap
        isLoading={loading}
        skeleton={
          <div className={gridClassName}>
            <StatCardSkeleton withDelta withTrend />
            <StatCardSkeleton withDelta withTrend />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
        }
      >
        {attendance && avgHours ? (
          <div
            className={`${gridClassName} transition-opacity duration-300 ${
              kpis.isPlaceholderData ? 'opacity-50' : 'opacity-100'
            }`}
          >
            <StatCard
              delta={attendance.delta}
              hint='vs période préc.'
              icon={Pulse}
              label={attendance.label}
              tone='success'
              trend={attendance.trend}
              unit={attendance.unit}
              value={attendance.value}
            />
            <StatCard
              delta={avgHours.delta}
              hint='vs période préc.'
              icon={Clock}
              label={avgHours.label}
              tone='accent'
              trend={avgHours.trend}
              unit={avgHours.unit}
              value={avgHours.value}
            />
            <StatCard
              hint={`dont ${managers} manager${managers > 1 ? 's' : ''}`}
              icon={Persons}
              label='Collaborateurs actifs'
              tone='accent'
              value={String(users.length)}
            />
            <StatCard
              hint='retards + absences'
              icon={TriangleExclamation}
              label='Alertes'
              tone={alerts > 0 ? 'warning' : 'success'}
              value={String(alerts)}
            />
          </div>
        ) : null}
      </SkeletonSwap>
    </section>
  );
}
