import { healthResponseSchema } from '@universo/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiRequestError, api } from './api';

function respond(status: number, body?: unknown) {
  const fetchMock = vi.fn(async () =>
    body === undefined ? new Response(null, { status }) : Response.json(body, { status }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api', () => {
  it('parses a success response and sends the cookie', async () => {
    const fetchMock = respond(200, { status: 'ok' });
    await expect(api('/health', healthResponseSchema)).resolves.toEqual({ status: 'ok' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('serializes json bodies', async () => {
    const fetchMock = respond(204);
    await api('/x', z.undefined(), { method: 'POST', json: { a: 1 } });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/x',
      expect.objectContaining({
        body: '{"a":1}',
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });

  it('throws the API error message', async () => {
    respond(404, { error: { code: 'NOT_FOUND', message: 'Não encontrado.' } });
    await expect(api('/x', z.unknown())).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Não encontrado.',
    });
  });

  it('falls back to a generic error for unexpected bodies', async () => {
    respond(502, 'Bad gateway');
    await expect(api('/x', z.unknown())).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
  });

  it('reports network failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('offline'))),
    );
    await expect(api('/x', z.unknown())).rejects.toBeInstanceOf(ApiRequestError);
    await expect(api('/x', z.unknown())).rejects.toMatchObject({ code: 'NETWORK' });
  });
});
