import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { parseEnv } from './env';

// postgres.js connects lazily; none of these requests reach the database.
const sql = postgres('postgres://u:p@127.0.0.1:1/none');
const app = buildApp(
  parseEnv({ DATABASE_URL: 'postgres://u:p@127.0.0.1:1/none', LOG_LEVEL: 'fatal' }),
  sql,
);
afterAll(() => app.close());

describe('auth guard and CSRF', () => {
  it('rejects requests without a session cookie', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/auth/me' });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('UNAUTHENTICATED');
  });

  it.each([
    ['text/plain', 'x'],
    ['application/x-www-form-urlencoded', 'email=a'],
    ['multipart/form-data; boundary=x', '--x--'],
  ])('rejects %s bodies on mutating routes', async (type, payload) => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'content-type': type },
      payload,
    });
    expect(res.statusCode).toBe(415);
    expect(res.json()).toHaveProperty('error.code');
  });

  it('validates the login body before touching the database', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'not-an-email', password: 'x' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION');
  });
});
