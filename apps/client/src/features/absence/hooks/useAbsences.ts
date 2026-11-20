import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  absenceQueryKeys,
  addHoliday,
  addHomeOffice,
  fetchAbsences,
  removeHoliday,
  removeHomeOffice,
} from '@/features/absence/api/absenceApi';
import type { AbsenceKind, AbsenceOverview } from '@/features/absence/types';

export function useAbsences(year: number) {
  return useQuery({
    queryKey: absenceQueryKeys.year(year),
    queryFn: () => fetchAbsences(year),
  });
}

export function useToggleAbsence(kind: AbsenceKind) {
  const queryClient = useQueryClient();
  const field = kind === 'home' ? 'home_office_days' : 'holiday_days';

  return useMutation<
    void,
    Error,
    { date: string; booked: boolean },
    { previous?: AbsenceOverview; year: number }
  >({
    mutationFn: async ({ date, booked }) => {
      if (kind === 'home') {
        if (booked) await removeHomeOffice(date);
        else await addHomeOffice(date);
        return;
      }
      if (booked) await removeHoliday(date);
      else await addHoliday(date);
    },
    onMutate: async ({ date, booked }) => {
      const year = Number(date.slice(0, 4));
      const key = absenceQueryKeys.year(year);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<AbsenceOverview>(key);
      queryClient.setQueryData<AbsenceOverview>(key, (current) => {
        if (!current) return current;
        const nextDays = current[field].filter((day) => day.date !== date);
        if (!booked) nextDays.push({ date, validated: false });
        nextDays.sort((left, right) => left.date.localeCompare(right.date));
        return { ...current, [field]: nextDays };
      });
      return { previous, year };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          absenceQueryKeys.year(context.year),
          context.previous,
        );
      }
    },
    onSettled: (_data, _error, _variables, context) => {
      if (!context) return;
      void queryClient.invalidateQueries({
        queryKey: absenceQueryKeys.year(context.year),
      });
    },
  });
}
