export function toIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIso(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function isWeekend(iso: string): boolean {
  const day = parseIso(iso).getDay();
  return day === 0 || day === 6;
}

/** Lundi de la semaine, au format YYYY-MM-DD. */
export function weekStart(iso: string): string {
  const date = parseIso(iso);
  const day = date.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + offset);
  return toIso(date);
}

/** Lundi de la semaine suivante, au format YYYY-MM-DD. */
export function nextWeekStart(today = new Date()): string {
  const monday = parseIso(weekStart(toIso(today)));
  monday.setDate(monday.getDate() + 7);
  return toIso(monday);
}

export function weekdayCount(
  dates: Iterable<string>,
  include: (iso: string) => boolean,
): number {
  let count = 0;
  for (const iso of dates) {
    if (!isWeekend(iso) && include(iso)) count += 1;
  }
  return count;
}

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

export function formatDay(iso: string): string {
  return parseIso(iso).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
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
