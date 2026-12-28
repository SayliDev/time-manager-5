import { parseIso, toIso, weekStart } from '@/shared/lib/dates';

export function getWorkWeek(today: Date): { from: string; to: string } {
  const monday = weekStart(toIso(today));
  const friday = parseIso(monday);
  friday.setDate(friday.getDate() + 4);
  return { from: monday, to: toIso(friday) };
}
