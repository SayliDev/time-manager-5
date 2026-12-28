import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query';
import {
  absenceQueryKeys,
  fetchValidationRequests,
  rejectHoliday,
  rejectHomeOffice,
  validateHoliday,
  validateHomeOffice,
  validationQueryKeys,
  type ValidationRequests,
} from '@/features/absence/api/absenceApi';

export function useValidationRequests(years: number[], enabled: boolean) {
  return useQueries({
    queries: years.map((year) => ({
      queryKey: validationQueryKeys.year(year),
      queryFn: () => fetchValidationRequests(year),
      enabled,
    })),
  });
}

export function useValidateRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { kind: 'home' | 'holiday'; id: number }) => {
      if (input.kind === 'home') {
        await validateHomeOffice(input.id);
        return;
      }
      await validateHoliday(input.id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: validationQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: absenceQueryKeys.all });
    },
  });
}

export function useRejectRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { kind: 'home' | 'holiday'; id: number }) => {
      if (input.kind === 'home') {
        await rejectHomeOffice(input.id);
        return;
      }
      await rejectHoliday(input.id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: validationQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: absenceQueryKeys.all });
    },
  });
}

export function validationRows(results: { data?: ValidationRequests }[]) {
  return {
    homeOffice: results.flatMap((result) => result.data?.homeOffice ?? []),
    holidays: results.flatMap((result) => result.data?.holidays ?? []),
  };
}
