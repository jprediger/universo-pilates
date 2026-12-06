import { z } from 'zod';

/** Trimmed and lowercased, so lookups and the unique index agree. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Informe um e-mail válido.' }));

// The upper bound keeps argon2 from hashing arbitrarily large inputs.
const maxPasswordLength = 200;

/** Rules for a new password (set via an invite / password link, or the CLI). */
export const newPasswordSchema = z
  .string()
  .min(8, 'A senha deve ter pelo menos 8 caracteres.')
  .max(maxPasswordLength, 'Senha longa demais.');

export const loginInputSchema = z.object({
  email: emailSchema,
  // Only presence is checked at login; the strength rules apply when it is set.
  password: z.string().min(1, 'Informe a senha.').max(maxPasswordLength, 'Senha longa demais.'),
});
/** What the login form holds. */
export type LoginInput = z.input<typeof loginInputSchema>;
/** What is sent to the API (normalized email). */
export type LoginCredentials = z.output<typeof loginInputSchema>;

export const meResponseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  studioName: z.string(),
  isAdmin: z.boolean(),
});
export type Me = z.infer<typeof meResponseSchema>;
