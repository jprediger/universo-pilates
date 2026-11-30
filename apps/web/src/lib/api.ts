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

const networkError = () => new ApiRequestError(0, 'NETWORK', 'Sem conexão com o servidor.');

function responseError(status: number, body: unknown): ApiRequestError {
  const parsed = apiErrorSchema.safeParse(body);
  if (parsed.success) {
    return new ApiRequestError(status, parsed.data.error.code, parsed.data.error.message);
  }
  return new ApiRequestError(status, 'UNKNOWN', 'Algo deu errado. Tente novamente.');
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
    throw networkError();
  }

  const body: unknown =
    response.status === 204 ? undefined : await response.json().catch(() => null);

  if (!response.ok) {
    throw responseError(response.status, body);
  }

  return schema.parse(body);
}

/** POSTs a multipart form to `/api{path}`, reporting upload progress (0–1), which fetch can't. */
export function upload<S extends z.ZodType>(
  path: string,
  form: FormData,
  schema: S,
  onProgress?: (fraction: number) => void,
): Promise<z.output<S>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api${path}`);
    xhr.withCredentials = true;
    xhr.responseType = 'json';
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        onProgress?.(event.loaded / event.total);
      }
    });
    for (const event of ['error', 'abort', 'timeout']) {
      xhr.addEventListener(event, () => reject(networkError()));
    }
    xhr.addEventListener('load', () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(responseError(xhr.status, xhr.response));
        return;
      }
      const parsed = schema.safeParse(xhr.response);
      if (parsed.success) {
        resolve(parsed.data);
      } else {
        reject(responseError(xhr.status, null));
      }
    });
    xhr.send(form);
  });
}
