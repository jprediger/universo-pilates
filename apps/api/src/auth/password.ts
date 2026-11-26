import { hash, verify } from '@node-rs/argon2';

export const hashPassword = (password: string) => hash(password);

// Verified against when the email is unknown, so both paths cost one argon2 run.
// Built at startup so not even the first unknown-email login pays for hashing it.
const dummyHash = hash('unknown-user-placeholder');

/** Constant-time-ish check: always runs argon2, even when there is no stored hash. */
export async function verifyPassword(storedHash: string | undefined, password: string) {
  if (storedHash === undefined) {
    await verify(await dummyHash, password);
    return false;
  }
  return verify(storedHash, password);
}
