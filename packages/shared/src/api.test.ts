import { describe, expect, it } from 'vitest';
import { apiErrorSchema } from './api';

describe('apiErrorSchema', () => {
  it('accepts the error shape', () => {
    const body = { error: { code: 'NOT_FOUND', message: 'Não encontrado' } };
    expect(apiErrorSchema.parse(body)).toEqual(body);
  });

  it('rejects other shapes', () => {
    expect(apiErrorSchema.safeParse({ message: 'x' }).success).toBe(false);
  });
});
