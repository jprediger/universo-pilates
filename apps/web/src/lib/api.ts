import { apiErrorSchema } from '@universo/shared';
import type { z } from 'zod';

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

type ApiInit = Omit<RequestInit, 'body'> & { json?: unknown };

/**
 * Calls `/api{path}` with the session cookie and parses the response with `schema`.
 * Failures throw `ApiRequestError` carrying the API's pt-BR message.
 */
export async function api<S extends z.ZodType>(
  path: string,
  schema: S,
  { json, headers, ...init }: ApiInit = {},
): Promise<z.output<S>> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      credentials: 'include',
      headers: json === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
      body: json === undefined ? undefined : JSON.stringify(json),
    });
  } catch {
    throw new ApiRequestError(0, 'NETWORK', 'Sem conexão com o servidor.');
  }

  const body: unknown =
    response.status === 204 ? undefined : await response.json().catch(() => null);

  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(body);
    if (parsed.success) {
      throw new ApiRequestError(response.status, parsed.data.error.code, parsed.data.error.message);
    }
    throw new ApiRequestError(response.status, 'UNKNOWN', 'Algo deu errado. Tente novamente.');
  }

  return schema.parse(body);
}
