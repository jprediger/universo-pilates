import { describe, expect, it } from 'vitest';
import { acceptLinkInputSchema, inviteInputSchema } from './instructors';

describe('inviteInputSchema', () => {
  it('normalizes the email', () => {
    expect(inviteInputSchema.parse({ email: ' Ana@Studio.com ' }).email).toBe('ana@studio.com');
  });
});

describe('acceptLinkInputSchema', () => {
  it('accepts a password alone (password reset)', () => {
    expect(acceptLinkInputSchema.safeParse({ password: '12345678' }).success).toBe(true);
  });

  it('trims the name and rejects a blank one', () => {
    expect(acceptLinkInputSchema.parse({ name: ' Ana ', password: '12345678' }).name).toBe('Ana');
    expect(acceptLinkInputSchema.safeParse({ name: '  ', password: '12345678' }).success).toBe(
      false,
    );
  });

  it('applies the new password rules', () => {
    expect(acceptLinkInputSchema.safeParse({ password: '1234567' }).success).toBe(false);
  });
});
