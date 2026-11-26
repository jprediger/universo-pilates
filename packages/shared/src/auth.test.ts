import { describe, expect, it } from 'vitest';
import { loginInputSchema, newPasswordSchema } from './auth';

describe('loginInputSchema', () => {
  it('normalizes the email', () => {
    const parsed = loginInputSchema.parse({ email: '  Ana@Studio.COM ', password: 'x' });
    expect(parsed.email).toBe('ana@studio.com');
  });

  it('rejects an invalid email with a pt-BR message', () => {
    const result = loginInputSchema.safeParse({ email: 'ana', password: 'x' });
    expect(result.error?.issues[0]?.message).toBe('Informe um e-mail válido.');
  });

  it('requires a password', () => {
    expect(loginInputSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });

  it('caps the password length', () => {
    const password = 'x'.repeat(201);
    expect(loginInputSchema.safeParse({ email: 'a@b.co', password }).success).toBe(false);
  });
});

describe('newPasswordSchema', () => {
  it('requires at least 8 characters', () => {
    expect(newPasswordSchema.safeParse('1234567').success).toBe(false);
    expect(newPasswordSchema.safeParse('12345678').success).toBe(true);
  });
});
