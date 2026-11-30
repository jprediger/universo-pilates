import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { loggableError } from './errors';

describe('loggableError', () => {
  it('drops the query parameters drizzle puts in its error message', () => {
    const cause = new Error('connection refused');
    const error = new DrizzleQueryError('insert into students …', ['Hérnia de disco'], cause);
    const logged = loggableError(error);
    expect(logged).toBe(cause);
    expect(JSON.stringify(logged)).not.toContain('Hérnia');
  });

  it('replaces a drizzle error without a cause by a generic one', () => {
    const logged = loggableError(new DrizzleQueryError('update …', ['Hérnia'], undefined));
    expect(logged).toBeInstanceOf(Error);
    expect(String(logged)).not.toContain('Hérnia');
  });

  it('keeps other errors as they are', () => {
    const error = new Error('boom');
    expect(loggableError(error)).toBe(error);
  });
});
