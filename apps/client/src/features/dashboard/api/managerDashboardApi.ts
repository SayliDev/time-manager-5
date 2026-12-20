import type {
  ActivityItem,
  DashboardPeriod,
  ManagerDashboardKpis,
  UserPresence,
} from '@/features/dashboard/types';
import type { TrendPoint } from '@/features/reports/types';
import type { DayHours } from '@/features/time/types';
import type { PresenceStatus } from '@/features/users/types';
import { request } from '@/shared/api/client';
import { formatDecimal } from '@/shared/lib/format';
import { toHHMM } from '../lib/clock';

/* ------------------------------------------------------------------ */
/*  Contrat de l'API (apps/api/app/db/schemas/dashboard_schema.py)    */
/* ------------------------------------------------------------------ */

export interface IndicatorDto {
  value: number;
  delta: number;
  trend: number[];
}

export interface DashboardKpisDto {
  attendance_rate: IndicatorDto;
  avg_weekly_hours: IndicatorDto;
  alerts: number;
}

export interface DashboardHoursDto {
  label: string;
  onsite: number;
  remote: number;
}

export interface PresenceDto {
  id_user: number;
  presence: PresenceStatus;
  weekly_hours: number;
  last_clock_at: string | null;
}

export interface ActivityEventDto {
  id: number;
  id_user: number;
  type: 'arrival' | 'departure' | 'alert';
  at: string;
  label: string;
}

/* ------------------------------------------------------------------ */
/*  Mapping API ⇄ domaine                                              */
/* ------------------------------------------------------------------ */

const WEEK_TREND_LABELS = ['S-5', 'S-4', 'S-3', 'S-2', 'S-1', 'Cette sem.'];
const MONTH_TREND_LABELS = ['M-5', 'M-4', 'M-3', 'M-2', 'M-1', 'Ce mois'];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toTrendPoints(
  values: number[],
  period: DashboardPeriod,
): TrendPoint[] {
  const labels = period === 'week' ? WEEK_TREND_LABELS : MONTH_TREND_LABELS;
  return values.map((value, index) => ({
    label: labels[index] ?? String(index + 1),
    value,
  }));
}

function toManagerDashboardKpis(
  dto: DashboardKpisDto,
  period: DashboardPeriod,
): ManagerDashboardKpis {
  return {
    attendance: {
      id: 'attendance',
      label: 'Taux de présence',
      description: 'Part des jours ouvrés avec au moins un pointage.',
      value: String(Math.round(dto.attendance_rate.value)),
      unit: '%',
      delta: dto.attendance_rate.delta,
      positiveIsGood: true,
      trend: toTrendPoints(dto.attendance_rate.trend, period),
    },
    avgHours: {
      id: 'avgHours',
      label: 'Heures moy. / semaine',
      description: 'Moyenne des heures travaillées par employé.',
      value: formatDecimal(dto.avg_weekly_hours.value),
      unit: 'h',
      delta: dto.avg_weekly_hours.delta,
      positiveIsGood: true,
      trend: toTrendPoints(dto.avg_weekly_hours.trend, period),
    },
    alerts: dto.alerts,
  };
}

function formatHoursLabel(label: string): string {
  if (!ISO_DATE_RE.test(label)) {
    return label;
  }
  return new Date(`${label}T00:00:00`).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
  });
}

function toDayHours(dto: DashboardHoursDto): DayHours {
  return {
    day: formatHoursLabel(dto.label),
    hours: Number((dto.onsite + dto.remote).toFixed(2)),
    onsite: dto.onsite,
    remote: dto.remote,
  };
}

function toUserPresence(dto: PresenceDto): UserPresence {
  return {
    userId: String(dto.id_user),
    presence: dto.presence,
    weeklyHours: dto.weekly_hours,
    lastClock: dto.last_clock_at ? toHHMM(new Date(dto.last_clock_at)) : null,
  };
}

function toActivityItem(dto: ActivityEventDto): ActivityItem {
  return {
    id: String(dto.id),
    userId: String(dto.id_user),
    type: dto.type,
    time: toHHMM(new Date(dto.at)),
    label: dto.label,
  };
}

/* ------------------------------------------------------------------ */
/*  Requêtes                                                           */
/* ------------------------------------------------------------------ */

export const managerDashboardQueryKeys = {
  all: ['manager-dashboard'] as const,
  kpis: (period: DashboardPeriod) =>
    [...managerDashboardQueryKeys.all, 'kpis', period] as const,
  hours: (period: DashboardPeriod) =>
    [...managerDashboardQueryKeys.all, 'hours', period] as const,
  presence: () => [...managerDashboardQueryKeys.all, 'presence'] as const,
  activity: (limit: number) =>
    [...managerDashboardQueryKeys.all, 'activity', limit] as const,
};

export async function fetchDashboardKpis(
  period: DashboardPeriod,
): Promise<ManagerDashboardKpis> {
  const params = new URLSearchParams({ period });
  const dto = await request<DashboardKpisDto>(`/api/dashboard/kpis?${params}`);
  return toManagerDashboardKpis(dto, period);
}

export async function fetchDashboardHours(
  period: DashboardPeriod,
): Promise<DayHours[]> {
  const params = new URLSearchParams({ period });
  const dtos = await request<DashboardHoursDto[]>(
    `/api/dashboard/hours?${params}`,
  );
  return dtos.map(toDayHours);
}

export async function fetchDashboardPresence(): Promise<UserPresence[]> {
  const dtos = await request<PresenceDto[]>('/api/dashboard/presence');
  return dtos.map(toUserPresence);
}

export async function fetchDashboardActivity(
  limit = 10,
): Promise<ActivityItem[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  const dtos = await request<ActivityEventDto[]>(
    `/api/dashboard/activity?${params}`,
  );
  return dtos.map(toActivityItem);
}
