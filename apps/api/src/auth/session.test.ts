import { describe, expect, it } from 'vitest';
import {
  generateToken,
  hashToken,
  isExpired,
  SESSION_TTL_MS,
  sessionExpiry,
  shouldRenew,
} from './session';

const day = 24 * 60 * 60 * 1000;
const now = new Date('2026-01-10T12:00:00Z');
const at = (ms: number) => new Date(now.getTime() + ms);

describe('tokens', () => {
  it('generates 32 random bytes as base64url', () => {
    const token = generateToken();
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect(token).not.toBe(generateToken());
  });

  it('hashes with sha256 hex, deterministically', () => {
    expect(hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });
});

describe('expiry and renewal', () => {
  it('expires 30 days from now', () => {
    expect(sessionExpiry(now).getTime() - now.getTime()).toBe(SESSION_TTL_MS);
    expect(SESSION_TTL_MS).toBe(30 * day);
  });

  it('is expired at or after expires_at', () => {
    expect(isExpired(at(1), now)).toBe(false);
    expect(isExpired(at(0), now)).toBe(true);
    expect(isExpired(at(-1), now)).toBe(true);
  });

  it('does not renew a session extended less than a day ago', () => {
    expect(shouldRenew(sessionExpiry(now), now)).toBe(false);
    expect(shouldRenew(at(29 * day + 1), now)).toBe(false);
  });

  it('renews once a day has passed', () => {
    expect(shouldRenew(at(29 * day - 1), now)).toBe(true);
    expect(shouldRenew(at(1), now)).toBe(true);
  });
});
