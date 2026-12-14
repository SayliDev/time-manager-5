import type { Kpi } from '@/features/reports/types';
import type { PresenceStatus } from '@/features/users/types';

export interface ActivityItem {
  id: string;
  userId: string;
  type: 'arrival' | 'departure' | 'alert';
  time: string;
  label: string;
}

export type DashboardPeriod = 'week' | 'month';

export interface ManagerDashboardKpis {
  attendance: Kpi;
  avgHours: Kpi;
  alerts: number;
}

export interface UserPresence {
  userId: string;
  presence: PresenceStatus;
  weeklyHours: number;
  lastClock: string | null;
}
