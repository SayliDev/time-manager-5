import { useState } from 'react';
import { sileo } from 'sileo';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { QuotaCalendar } from '@/features/absence/components/QuotaCalendar';
import { ValidationQueue } from '@/features/absence/components/ValidationQueue';
import { useAbsences, useToggleAbsence } from '@/features/absence/hooks/useAbsences';
import {
  formatWeek,
  isWeekend,
  toIso,
  weekdayCount,
  weekStart,
  weeksOverlappingMonth,
} from '@/features/absence/lib/dates';
import type { AbsenceDay } from '@/features/absence/types';
import { isManagerRole } from '@/features/users/lib/names';
import { ApiError } from '@/shared/api/client';
import { PageHeader } from '@/shared/ui/PageHeader';

function currentMonth(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function focusWeek(month: Date): string {
  const today = new Date();
  const showsToday =
    today.getFullYear() === month.getFullYear() &&
    today.getMonth() === month.getMonth();
  if (showsToday) return weekStart(toIso(today));
  return weeksOverlappingMonth(month)[0];
}

function failure(error: unknown): string {
  return error instanceof ApiError ? error.detail : 'Une erreur est survenue.';
}

function partition(days: AbsenceDay[] | undefined) {
  const pending = new Set<string>();
  const validated = new Set<string>();
  for (const day of days ?? []) {
    if (day.validated) validated.add(day.date);
    else pending.add(day.date);
  }
  return {
    pending,
    validated,
    all: new Set([...pending, ...validated]),
  };
}

export function AbsencePage() {
  const currentUser = useCurrentUser();
  const [homeMonth, setHomeMonth] = useState(currentMonth);
  const [holidayMonth, setHolidayMonth] = useState(currentMonth);
  const homeQuery = useAbsences(homeMonth.getFullYear());
  const holidayQuery = useAbsences(holidayMonth.getFullYear());
  const homeToggle = useToggleAbsence('home');
  const holidayToggle = useToggleAbsence('holiday');

  const home = homeQuery.data;
  const holiday = holidayQuery.data;
  const homeStatus = partition(home?.home_office_days);
  const homeHolidayStatus = partition(home?.holiday_days);
  const holidayStatus = partition(holiday?.holiday_days);
  const holidayHomeStatus = partition(holiday?.home_office_days);
  const homeDays = homeStatus.all;
  const holidayDays = holidayStatus.all;
  const homeBlocked = homeHolidayStatus.all;
  const holidayBlocked = holidayHomeStatus.all;
  const canValidate = Boolean(
    currentUser.data && isManagerRole(currentUser.data.role),
  );
  const validationYears = [
    ...new Set([homeMonth.getFullYear(), holidayMonth.getFullYear()]),
  ];

  const homeQuota = home?.day_week ?? 0;
  const canBookHome = Boolean(
    home?.has_contract && home.home_office === 'Y' && homeQuota > 0,
  );
  const holidayQuota = holiday?.holiday_by_year ?? 0;
  const canBookHoliday = Boolean(holiday?.has_contract && holidayQuota > 0);
  const holidayYear = holidayMonth.getFullYear();
  const holidayUsed = weekdayCount(holidayDays, (iso) =>
    iso.startsWith(`${holidayYear}-`),
  );
  const homeFocus = focusWeek(homeMonth);
  const todayWeek = weekStart(toIso(new Date()));
  const homeWeekUsed = weekdayCount(
    homeDays,
    (iso) => weekStart(iso) === homeFocus,
  );

  const homeNotice = homeQuery.isError
    ? failure(homeQuery.error)
    : !home
    ? undefined
    : !home.has_contract
      ? 'Aucun contrat actif : le télétravail ne peut pas être posé.'
      : !canBookHome
        ? 'Votre contrat ne prévoit pas de télétravail.'
        : 'Les week-ends ne comptent pas. Un jour déjà en congé reste indisponible.';

  const holidayNotice = holidayQuery.isError
    ? failure(holidayQuery.error)
    : !holiday
    ? undefined
    : !holiday.has_contract
      ? 'Aucun contrat actif : les congés ne peuvent pas être posés.'
      : !canBookHoliday
        ? 'Votre contrat ne prévoit pas de congés.'
        : 'Les week-ends ne comptent pas dans le solde annuel.';

  const toggleHome = (iso: string) => {
    const booked = homeDays.has(iso);
    if (!booked && isWeekend(iso)) return;
    if (!booked && homeBlocked.has(iso)) {
      sileo.error({
        title: 'Jour indisponible',
        description: 'Ce jour est déjà un congé.',
      });
      return;
    }
    if (!booked && !canBookHome) {
      sileo.error({
        title: 'Télétravail indisponible',
        description: homeNotice ?? 'Votre contrat ne prévoit pas de télétravail.',
      });
      return;
    }
    if (
      !booked &&
      weekdayCount(homeDays, (day) => weekStart(day) === weekStart(iso)) >=
        homeQuota
    ) {
      sileo.error({
        title: 'Quota atteint',
        description: `Quota de télétravail atteint pour cette semaine (${homeQuota} jour${homeQuota > 1 ? 's' : ''}).`,
      });
      return;
    }
    homeToggle.mutate(
      { date: iso, booked },
      {
        onError: (error) =>
          sileo.error({
            title: 'Télétravail non enregistré',
            description: failure(error),
          }),
      },
    );
  };

  const toggleHoliday = (iso: string) => {
    const booked = holidayDays.has(iso);
    if (!booked && isWeekend(iso)) return;
    if (!booked && holidayBlocked.has(iso)) {
      sileo.error({
        title: 'Jour indisponible',
        description: 'Ce jour est déjà en télétravail.',
      });
      return;
    }
    if (!booked && !canBookHoliday) {
      sileo.error({
        title: 'Congé indisponible',
        description: holidayNotice ?? 'Votre contrat ne prévoit pas de congés.',
      });
      return;
    }
    const year = Number(iso.slice(0, 4));
    if (
      !booked &&
      weekdayCount(holidayDays, (day) => day.startsWith(`${year}-`)) >=
        holidayQuota
    ) {
      sileo.error({
        title: 'Quota atteint',
        description: `Quota de congés atteint pour ${year} (${holidayQuota} jour${holidayQuota > 1 ? 's' : ''}).`,
      });
      return;
    }
    holidayToggle.mutate(
      { date: iso, booked },
      {
        onError: (error) =>
          sileo.error({
            title: 'Congé non enregistré',
            description: failure(error),
          }),
      },
    );
  };

  return (
    <>
      <PageHeader
        description='Posez votre télétravail dans la limite hebdomadaire du contrat, et vos congés dans la limite annuelle.'
        title='Absences'
      />
      <div className='grid grid-cols-1 gap-4 xl:grid-cols-2 3xl:gap-5'>
        <QuotaCalendar
          canAdd={canBookHome}
          description='Jours de télétravail, dans la limite du contrat pour chaque semaine.'
          isLoading={homeQuery.isPending}
          month={homeMonth}
          centeredNotice={
            home && !homeQuery.isError && home.has_contract && !canBookHome
              ? 'Votre contrat ne prévoit pas de télétravail.'
              : undefined
          }
          notice={
            home && !homeQuery.isError && home.has_contract && !canBookHome
              ? undefined
              : homeNotice
          }
          pendingDate={homeToggle.isPending ? homeToggle.variables?.date ?? null : null}
          quota={homeQuota}
          pending={homeStatus.pending}
          validated={homeStatus.validated}
          title='Télétravail'
          unit={homeFocus === todayWeek ? 'Cette semaine' : formatWeek(homeFocus)}
          used={homeWeekUsed}
          weeks={weeksOverlappingMonth(homeMonth).map((start) => ({
            id: start,
            label: formatWeek(start),
            used: weekdayCount(homeDays, (iso) => weekStart(iso) === start),
            quota: homeQuota,
          }))}
          blocked={homeBlocked}
          onMonthChange={setHomeMonth}
          onToggle={toggleHome}
        />
        <QuotaCalendar
          canAdd={canBookHoliday}
          description='Jours de congés, dans la limite annuelle du contrat.'
          isLoading={holidayQuery.isPending}
          month={holidayMonth}
          notice={holidayNotice}
          pendingDate={
            holidayToggle.isPending ? holidayToggle.variables?.date ?? null : null
          }
          quota={holidayQuota}
          pending={holidayStatus.pending}
          validated={holidayStatus.validated}
          title='Congés'
          unit={`Solde ${holidayYear}`}
          used={holidayUsed}
          blocked={holidayBlocked}
          onMonthChange={setHolidayMonth}
          onToggle={toggleHoliday}
        />
      </div>
      {canValidate ? (
        <div className='mt-6 flex flex-col gap-4'>
          <div>
            <h2 className='text-lg font-semibold text-foreground'>
              Validation des demandes
            </h2>
            <p className='mt-1 text-sm text-muted'>
              Le bleu est en attente, le vert est validé. Le télétravail se
              valide jour par jour, les congés par période continue.
            </p>
          </div>
          <ValidationQueue years={validationYears} />
        </div>
      ) : null}
    </>
  );
}
