import { useQuery } from '@tanstack/react-query';
import {
  type AcceptLinkInput,
  type LoginCredentials,
  linkInfoResponseSchema,
  meResponseSchema,
} from '@universo/shared';
import { z } from 'zod';
import { ApiRequestError, api } from './api';

export const meQueryKey = ['me'] as const;

/** The logged-in instructor. Fetched once per page load; 401 means "not logged in". */
export function useMe() {
  return useQuery({
    queryKey: meQueryKey,
    queryFn: () => api('/auth/me', meResponseSchema),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export const isUnauthenticated = (error: unknown) =>
  error instanceof ApiRequestError && error.status === 401;

export function login(input: LoginCredentials) {
  return api('/auth/login', meResponseSchema, { method: 'POST', json: input });
}

export function logout() {
  return api('/auth/logout', z.undefined(), { method: 'POST' });
}

export function getLink(token: string) {
  return api('/links/lookup', linkInfoResponseSchema, { method: 'POST', json: { token } });
}

/** Sets the password (and name, for an invite) and logs in. */
export function acceptLink(token: string, input: AcceptLinkInput) {
  return api('/links/accept', meResponseSchema, { method: 'POST', json: { ...input, token } });
}
