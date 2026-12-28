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

/** Lundi de la semaine ISO, au format YYYY-MM-DD. */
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
