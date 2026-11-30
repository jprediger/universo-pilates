import type { ApiError } from '@universo/shared';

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
