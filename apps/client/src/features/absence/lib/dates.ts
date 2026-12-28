import { parseIso, toIso, weekStart } from '@/shared/lib/dates';

export function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - offset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

export function shiftMonth(month: Date, delta: number): Date {
  return new Date(month.getFullYear(), month.getMonth() + delta, 1);
}

export function formatMonth(month: Date): string {
  return month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

export function formatWeek(mondayIso: string): string {
  const monday = parseIso(mondayIso);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  const start = monday.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
  });
  const end = friday.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
  });
  return `${start} – ${end}`;
}

export function weeksOverlappingMonth(month: Date): string[] {
  const first = toIso(new Date(month.getFullYear(), month.getMonth(), 1));
  const last = toIso(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const weeks: string[] = [];
  let cursor = weekStart(first);
  while (cursor <= last) {
    weeks.push(cursor);
    const next = parseIso(cursor);
    next.setDate(next.getDate() + 7);
    cursor = toIso(next);
  }
  return weeks;
}
