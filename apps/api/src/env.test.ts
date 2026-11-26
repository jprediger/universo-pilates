import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('applies defaults', () => {
    const env = parseEnv({ DATABASE_URL: 'postgres://u:p@db:5432/x' });
    expect(env).toMatchObject({ PORT: 3000, NODE_ENV: 'production', MEDIA_DIR: '/data/media' });
  });

  it('coerces the port', () => {
    expect(parseEnv({ DATABASE_URL: 'postgres://db/x', PORT: '8080' }).PORT).toBe(8080);
  });

  it('fails fast naming the missing variable', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejects a non-postgres url', () => {
    expect(() => parseEnv({ DATABASE_URL: 'mysql://db/x' })).toThrow(/DATABASE_URL/);
  });
});
