import type { ApiError } from '@universo/shared';
import { DrizzleQueryError } from 'drizzle-orm';

export function apiError(code: string, message: string): ApiError {
  return { error: { code, message } };
}

/** Thrown by routes; the error handler replies with its status and pt-BR message. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = () => new AppError(404, 'NOT_FOUND', 'Não encontrado.');

/** Drizzle puts the query parameters (student health notes…) in its message: log the cause instead. */
export function loggableError(error: unknown) {
  if (error instanceof DrizzleQueryError) {
    return error.cause instanceof Error ? error.cause : new Error('Database query failed');
  }
  return error;
}
