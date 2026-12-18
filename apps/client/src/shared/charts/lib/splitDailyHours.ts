import type { DayHours } from '@/features/time/types';

/** Split daily totals without changing the total or the onsite/remote ratio. */
export function splitDailyHours(day: DayHours, target: number | undefined) {
  const hours = Math.max(0, day.hours);
  const extraHours = target !== undefined && target > 0 ? Math.max(0, hours - target) : 0;
  const regularHours = hours - extraHours;
  const modeHours = (day.onsite ?? 0) + (day.remote ?? 0);
  const onsiteRatio = modeHours > 0 ? (day.onsite ?? 0) / modeHours : 1;
  return {
    ...day,
    delayHours: Math.max(0, day.lateMinutes ?? 0) / 60,
    regularHours,
    regularOnsite: regularHours * onsiteRatio,
    regularRemote: regularHours * (1 - onsiteRatio),
    extraHours,
  };
}
