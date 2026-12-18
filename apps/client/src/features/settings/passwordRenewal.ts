import { request } from '@/shared/api/client';

const PARIS = 'Europe/Paris';
const DAY_MS = 86_400_000;

export const renewalKey = ['settings', 'password-renewal'] as const;

function parisDay(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: PARIS,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(value('year'), value('month') - 1, value('day'));
}

function addMonths(dayUtc: number, months: number): number {
  const date = new Date(dayUtc);
  const year = date.getUTCFullYear();
  const monthIndex = date.getUTCMonth() + months;
  const day = date.getUTCDate();
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return Date.UTC(year, monthIndex, Math.min(day, lastDay));
}

export function passwordRenewalDays(
  passwordSetAt: string,
  months: number,
  now = new Date(),
): number | null {
  const setAt = new Date(passwordSetAt);
  if (Number.isNaN(setAt.getTime())) return null;
  const due = addMonths(parisDay(setAt), months);
  return Math.round((due - parisDay(now)) / DAY_MS);
}

export function countdownLabel(days: number): string {
  if (days > 1) return `${days} jours`;
  if (days === 1) return '1 jour';
  if (days === 0) return 'Aujourd’hui';
  const late = -days;
  return late === 1 ? 'Dépassé de 1 jour' : `Dépassé de ${late} jours`;
}

export async function fetchRenewalMonths(): Promise<number> {
  const body = await request<{ months: number }>('/api/settings/password-renewal');
  return body.months;
}
