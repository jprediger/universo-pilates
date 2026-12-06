import { z } from 'zod';
import { emailSchema, newPasswordSchema } from './auth';

/** POST /admin/instructors: invite an instructor by e-mail. */
export const inviteInputSchema = z.object({ email: emailSchema });
export type InviteInput = z.input<typeof inviteInputSchema>;

/** An invite or password link; the web app turns the token into `/convite#<token>`. */
export const linkResponseSchema = z.object({ token: z.string(), expiresAt: z.iso.datetime() });
export type LinkResponse = z.infer<typeof linkResponseSchema>;

/** GET /admin/instructors: everyone in the studio, invited ones included. */
export const teamMemberSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  isAdmin: z.boolean(),
  /** Invited and hasn't set a password yet. */
  pending: z.boolean(),
});
export type TeamMember = z.infer<typeof teamMemberSchema>;
export const teamResponseSchema = z.array(teamMemberSchema);

/** The link token, sent in the body (never in a path, which ends up in access logs). */
export const linkTokenInputSchema = z.object({ token: z.string().min(1).max(100) });

/** POST /links/lookup (public): who the link is for. */
export const linkInfoResponseSchema = z.object({
  email: z.string(),
  studioName: z.string(),
  /** An invite: the name is asked for. Otherwise a password reset. */
  invite: z.boolean(),
});
export type LinkInfo = z.infer<typeof linkInfoResponseSchema>;

const nameSchema = z.string().trim().min(1, 'Informe seu nome.').max(100, 'Nome longo demais.');

/** The accept-link form: the password, and the name for an invite. */
export const acceptLinkInputSchema = z.object({
  name: nameSchema.optional(),
  password: newPasswordSchema,
});
export type AcceptLinkInput = z.infer<typeof acceptLinkInputSchema>;

/** POST /links/accept (public). */
export const acceptLinkRequestSchema = acceptLinkInputSchema.extend(linkTokenInputSchema.shape);
