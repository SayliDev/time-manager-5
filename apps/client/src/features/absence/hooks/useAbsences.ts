import { useQuery } from '@tanstack/react-query';
import {
  absenceQueryKeys,
  fetchAbsences,
} from '@/features/absence/api/absenceApi';

export function useAbsences(year: number) {
  return useQuery({
    queryKey: absenceQueryKeys.year(year),
    queryFn: () => fetchAbsences(year),
  });
}
