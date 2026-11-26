import type { ApiError } from '@universo/shared';

export function apiError(code: string, message: string): ApiError {
  return { error: { code, message } };
}
