import { useQuery } from '@tanstack/react-query';
import { request } from '@/shared/api/client';
import {
  fetchDailyHours, fetchWeekly, fetchWorkSessions, timeQueryKeys, toTimeEntry,
} from '@/features/dashboard/api/dashboardApi';

interface TimeSummary {
  total_hours: number;
  avg_weekly_hours: number;
  avg_weekly_hours_delta: number;
  overtime_hours: number;
  overtime_threshold_hours: number;
  late_count: number;
  missing_count: number;
}

export function useTimePageData(userId: string | undefined, from: string, to: string) {
  const id = userId ?? '';
  const enabled = Boolean(userId);
  const entriesQuery = useQuery({
    queryKey: timeQueryKeys.sessions(id, from, to),
    queryFn: () => fetchWorkSessions(id, from, to),
    enabled,
    select: (sessions) => sessions.map(toTimeEntry),
  });
  const hoursQuery = useQuery({
    queryKey: timeQueryKeys.daily(id, from, to),
    queryFn: () => fetchDailyHours(id, from, to),
    enabled,
  });
  const weeklyQuery = useQuery({
    queryKey: timeQueryKeys.weekly(id, from, to),
    queryFn: () => fetchWeekly(id, from, to),
    enabled,
    select: (weeks) => weeks.map((week) => ({
      id: week.start,
      label: `Semaine ${week.week}`,
      range: `${week.start.split('-').reverse().join('/')} – ${week.end.split('-').reverse().join('/')}`,
      hours: week.hours,
      days: week.days_worked,
    })),
  });
  const summaryQuery = useQuery({
    queryKey: [...timeQueryKeys.user(id), 'summary', from, to],
    queryFn: () => request<TimeSummary>(
      `/api/users/${id}/time-summary?${new URLSearchParams({ from, to })}`,
    ),
    enabled,
  });
  return { entriesQuery, hoursQuery, weeklyQuery, summaryQuery };
}
