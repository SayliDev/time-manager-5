import { House, Sun, Umbrella } from '@gravity-ui/icons';
import { useCallback, useRef, useState } from 'react';
import { sileo } from 'sileo';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { QuotaCalendar } from '@/features/absence/components/QuotaCalendar';
import { ValidationQueue } from '@/features/absence/components/ValidationQueue';
import { useAbsences } from '@/features/absence/hooks/useAbsences';
import { useToggleAbsence } from '@/features/absence/hooks/useAbsenceMutations';
import { formatWeek, weeksOverlappingMonth } from '@/features/absence/lib/dates';
import { isWeekend, toIso, weekdayCount, weekStart } from '@/shared/lib/dates';
import { formatDay } from '@/shared/lib/format';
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

function noticeFor(
  query: { isError: boolean; error: unknown },
  data: { hasContract: boolean } | undefined,
  canBook: boolean,
  noContractMsg: string,
  noQuotaMsg: string,
  defaultMsg: string,
): string | undefined {
  if (query.isError) return failure(query.error);
  if (!data) return undefined;
  if (!data.hasContract) return noContractMsg;
  if (!canBook) return noQuotaMsg;
  return defaultMsg;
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
  const homeStatus = partition(home?.homeOfficeDays);
  const homeHolidayStatus = partition(home?.holidayDays);
  const holidayStatus = partition(holiday?.holidayDays);
  const holidayHomeStatus = partition(holiday?.homeOfficeDays);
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

  const homeQuota = home?.dayWeek ?? 0;
  const canBookHome = Boolean(
    home?.hasContract && home.homeOfficeEnabled && homeQuota > 0,
  );
  const holidayQuota = holiday?.holidayByYear ?? 0;
  const canBookHoliday = Boolean(holiday?.hasContract && holidayQuota > 0);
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

  const homeNotice = noticeFor(
    homeQuery, home, canBookHome,
    'Aucun contrat actif : le télétravail ne peut pas être posé.',
    'Votre contrat ne prévoit pas de télétravail.',
    'Les week-ends ne comptent pas. Un jour déjà en congé reste indisponible.',
  );

  const holidayNotice = noticeFor(
    holidayQuery, holiday, canBookHoliday,
    'Aucun contrat actif : les congés ne peuvent pas être posés.',
    'Votre contrat ne prévoit pas de congés.',
    'Les week-ends ne comptent pas dans le solde annuel.',
  );

  const today = toIso(new Date());

  const pendingRemovals = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const [removedDays, setRemovedDays] = useState<Set<string>>(new Set());

  const scheduleRemoval = useCallback(
    (kind: 'home' | 'holiday', iso: string, label: string) => {
      setRemovedDays((prev) => new Set(prev).add(iso));
      let toastId: string;
      const timer = setTimeout(() => {
        pendingRemovals.current.delete(iso);
        sileo.dismiss(toastId);
        (kind === 'home' ? homeToggle : holidayToggle).mutate(
          { date: iso, booked: true },
          {
            onError: (error) =>
              sileo.error({ title: `${label} non retiré`, description: failure(error) }),
          },
        );
        setRemovedDays((prev) => {
          const next = new Set(prev);
          next.delete(iso);
          return next;
        });
      }, 6000);
      pendingRemovals.current.set(iso, timer);
      toastId = sileo.info({
        title: `${label} retiré`,
        description: formatDay(iso),
        duration: 6000,
        button: {
          title: 'Annuler',
          onClick: () => {
            clearTimeout(pendingRemovals.current.get(iso));
            pendingRemovals.current.delete(iso);
            setRemovedDays((prev) => {
              const next = new Set(prev);
              next.delete(iso);
              return next;
            });
            sileo.dismiss(toastId);
          },
        },
      });
    },
    [homeToggle, holidayToggle],
  );

  const filterRemoved = (set: Set<string>) => {
    if (removedDays.size === 0) return set;
    const filtered = new Set(set);
    for (const iso of removedDays) filtered.delete(iso);
    return filtered;
  };

  const toggleHome = (iso: string) => {
    if (removedDays.has(iso)) return;
    const booked = homeDays.has(iso);
    if (iso < today) {
      sileo.info({ title: 'Date passée', description: 'Une date passée ne peut pas être sélectionnée.' });
      return;
    }
    if (!booked && isWeekend(iso)) {
      sileo.info({ title: 'Week-end', description: 'Le télétravail n\u2019est pas disponible le week-end.' });
      return;
    }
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
    if (booked) {
      scheduleRemoval('home', iso, 'Télétravail');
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
    if (removedDays.has(iso)) return;
    const booked = holidayDays.has(iso);
    if (iso < today) {
      sileo.info({ title: 'Date passée', description: 'Une date passée ne peut pas être sélectionnée.' });
      return;
    }
    if (!booked && isWeekend(iso)) {
      sileo.info({ title: 'Week-end', description: 'Les congés ne sont pas disponibles le week-end.' });
      return;
    }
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
    if (booked) {
      scheduleRemoval('holiday', iso, 'Congé');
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
        title='Absences programmées'
      />
      <div className='grid grid-cols-1 gap-4 xl:grid-cols-2 3xl:gap-5'>
        <QuotaCalendar
          canAdd={canBookHome}
          description='Jours de télétravail, dans la limite du contrat pour chaque semaine.'
          isLoading={homeQuery.isPending}
          month={homeMonth}
          centeredNotice={
            home && !homeQuery.isError && home.hasContract && !canBookHome
              ? 'Votre contrat ne prévoit pas de télétravail.'
              : undefined
          }
          notice={
            home && !homeQuery.isError && home.hasContract && !canBookHome
              ? undefined
              : homeNotice
          }
          pendingDate={homeToggle.isPending ? homeToggle.variables?.date ?? null : null}
          quota={homeQuota}
          pending={filterRemoved(homeStatus.pending)}
          validated={filterRemoved(homeStatus.validated)}
          icon={<House aria-hidden className='size-4 shrink-0' />}
          title='Mes télétravails'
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
          pending={filterRemoved(holidayStatus.pending)}
          validated={filterRemoved(holidayStatus.validated)}
          icon={
            <span aria-hidden className='inline-flex shrink-0 items-center gap-0.5'>
              <Umbrella className='size-4' />
              <Sun className='size-3.5' />
            </span>
          }
          title='Mes congés'
          unit={`Solde ${holidayYear}`}
          used={holidayUsed}
          blocked={holidayBlocked}
          onMonthChange={setHolidayMonth}
          onToggle={toggleHoliday}
        />
      </div>
      {canValidate ? (
        <section aria-labelledby='validation-heading' className='mt-6 flex flex-col gap-4'>
          <div>
            <h2 className='text-lg font-semibold text-foreground' id='validation-heading'>
              Validation des demandes
            </h2>
            <p className='mt-1 text-sm text-muted'>
              Les demandes en attente apparaissent à gauche, les demandes
              validées à droite. Le télétravail se valide jour par jour, les
              congés par période continue.
            </p>
          </div>
          <ValidationQueue years={validationYears} />
        </section>
      ) : null}

    </>
  );
}
