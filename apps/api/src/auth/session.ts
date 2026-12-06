import { createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'sid';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
// Sliding renewal writes at most once a day per session instead of on every request.
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

/** A new session token: 32 random bytes, base64url (goes in the cookie only). */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/** The session row id: sha256 of the token, so a DB leak exposes no usable cookie. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// Invite and password links: sent by hand (WhatsApp), so a week to open them.
export const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function linkExpiry(now: Date): Date {
  return new Date(now.getTime() + LINK_TTL_MS);
}

export function sessionExpiry(now: Date): Date {
  return new Date(now.getTime() + SESSION_TTL_MS);
}

export function isExpired(expiresAt: Date, now: Date): boolean {
  return expiresAt.getTime() <= now.getTime();
}

/** True once the session was last extended more than a day ago. */
export function shouldRenew(expiresAt: Date, now: Date): boolean {
  return expiresAt.getTime() - now.getTime() < SESSION_TTL_MS - RENEW_AFTER_MS;
}
