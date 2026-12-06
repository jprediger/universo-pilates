import { useQuery } from '@tanstack/react-query';
import {
  type InviteInput,
  instructorListResponseSchema,
  linkResponseSchema,
  teamResponseSchema,
} from '@universo/shared';
import { z } from 'zod';
import { api } from './api';

export const instructorsKey = ['instructors'] as const;

/** The studio's active instructors, by name (pickers). */
export function useInstructors() {
  return useQuery({
    queryKey: instructorsKey,
    queryFn: () => api('/instructors', instructorListResponseSchema),
    staleTime: 5 * 60_000,
  });
}

/** Admin only: everyone in the studio, invited instructors first. */
export function useTeam() {
  return useQuery({
    queryKey: [...instructorsKey, 'team'],
    queryFn: () => api('/admin/instructors', teamResponseSchema),
  });
}

export function inviteInstructor(input: InviteInput) {
  return api('/admin/instructors', linkResponseSchema, { method: 'POST', json: input });
}

/** A fresh invite link (invited) or password link (active); older links stop working. */
export function newInstructorLink(id: string) {
  return api(`/admin/instructors/${id}/link`, linkResponseSchema, { method: 'POST' });
}

export function removeInstructor(id: string) {
  return api(`/admin/instructors/${id}`, z.undefined(), { method: 'DELETE' });
}

/** The page that accepts an invite or sets a new password. The token goes in the fragment,
 * which browsers never send to the server, so it stays out of access logs. */
export function linkUrl(token: string): string {
  return `${window.location.origin}/convite#${token}`;
}
