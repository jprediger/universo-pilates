import { useQuery } from '@tanstack/react-query';
import { instructorListResponseSchema } from '@universo/shared';
import { api } from './api';

/** The studio's instructors, by name. */
export function useInstructors() {
  return useQuery({
    queryKey: ['instructors'],
    queryFn: () => api('/instructors', instructorListResponseSchema),
    staleTime: 5 * 60_000,
  });
}
