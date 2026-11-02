import type { CalendarDate } from '@internationalized/date';

export const CURRENT_PERIODS = [
  { id: 'this-week', label: 'Cette semaine' },
  { id: 'this-month', label: 'Ce mois-ci' },
  { id: 'this-quarter', label: 'Ce trimestre' },
  { id: 'this-year', label: 'Cette année' },
] as const;

export const PERIOD_PRESETS = [
  { id: 't1', label: 'T1 · janvier – mars' },
  { id: 't2', label: 'T2 · avril – juin' },
  { id: 't3', label: 'T3 · juillet – septembre' },
  { id: 't4', label: 'T4 · octobre – décembre' },
  { id: 'last-week', label: 'Semaine dernière' },
  { id: 'last-month', label: 'Mois dernier' },
  { id: 'last-quarter', label: 'Trimestre dernier' },
  { id: 'last-year', label: 'Année dernière' },
  { id: 'custom', label: 'Personnalisée' },
] as const;

/** Inclusive calendar periods. Weeks run Monday through Sunday. */
export function getPeriodRange(preset: string, reference: CalendarDate) {
  const monthStart = reference.set({ day: 1 });
  const quarterStart = monthStart.set({ month: Math.floor((reference.month - 1) / 3) * 3 + 1 });
  if (/^t[1-4]$/.test(preset)) {
    const start = monthStart.set({ month: (Number(preset[1]) - 1) * 3 + 1 });
    return { start, end: start.add({ months: 3 }).subtract({ days: 1 }) };
  }
  switch (preset) {
    case 'this-week': {
      const weekday = (reference.toDate('UTC').getUTCDay() + 6) % 7;
      return { start: reference.subtract({ days: weekday }), end: reference };
    }
    case 'this-month':
      return { start: monthStart, end: reference };
    case 'this-quarter':
      return { start: quarterStart, end: reference };
    case 'this-year':
      return { start: monthStart.set({ month: 1 }), end: reference };
    case 'last-week': {
      const weekday = (reference.toDate('UTC').getUTCDay() + 6) % 7;
      const end = reference.subtract({ days: weekday + 1 });
      return { start: end.subtract({ days: 6 }), end };
    }
    case 'last-month':
      return { start: monthStart.subtract({ months: 1 }), end: monthStart.subtract({ days: 1 }) };
    case 'last-quarter':
      return { start: quarterStart.subtract({ months: 3 }), end: quarterStart.subtract({ days: 1 }) };
    case 'last-year': {
      const start = monthStart.set({ year: reference.year - 1, month: 1 });
      return { start, end: start.add({ years: 1 }).subtract({ days: 1 }) };
    }
    default:
      return null;
  }
}
