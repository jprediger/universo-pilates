import {
  instructorListResponseSchema,
  inviteInputSchema,
  linkResponseSchema,
  teamResponseSchema,
} from '@universo/shared';
import { and, asc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireAdmin } from '../auth/routes';
import { generateToken, hashToken, linkExpiry } from '../auth/session';
import type { Db } from '../db';
import { AppError, notFound } from '../errors';
import { instructors } from '../schema';

export interface InstructorOptions {
  db: Db;
}

// Invited instructors (no password yet) can't be picked as responsible or class instructor.
const active = isNotNull(instructors.passwordHash);

/** Throws 400 unless `id` is null or an active instructor of the studio. */
export async function checkInstructor(db: Db, id: string | null, studioId: string) {
  if (id === null) {
    return;
  }
  const [row] = await db
    .select({ id: instructors.id })
    .from(instructors)
    .where(and(eq(instructors.id, id), eq(instructors.studioId, studioId), active));
  if (!row) {
    throw new AppError(400, 'VALIDATION', 'Instrutor inválido.');
  }
}

/** GET /instructors; register inside the authenticated scope. */
export const instructorRoutes: FastifyPluginAsyncZod<InstructorOptions> = async (app, { db }) => {
  app.get(
    '/instructors',
    { schema: { response: { 200: instructorListResponseSchema } } },
    (request) =>
      db
        .select({ id: instructors.id, name: instructors.name })
        .from(instructors)
        .where(and(eq(instructors.studioId, request.studioId), active))
        .orderBy(asc(instructors.name)),
  );
};

const idParams = z.object({ id: z.uuid() });

/** /admin/instructors: invite, links and removal; register inside the authenticated scope. */
export const adminInstructorRoutes: FastifyPluginAsyncZod<InstructorOptions> = async (
  app,
  { db },
) => {
  app.addHook('onRequest', requireAdmin);

  /** Stores a new link token for the instructor (replacing any older one) and returns it. */
  async function newLink(id: string, studioId: string) {
    const token = generateToken();
    const expiresAt = linkExpiry(new Date());
    const [row] = await db
      .update(instructors)
      .set({ linkTokenHash: hashToken(token), linkExpiresAt: expiresAt })
      .where(and(eq(instructors.id, id), eq(instructors.studioId, studioId)))
      .returning({ id: instructors.id });
    if (!row) {
      throw notFound();
    }
    return { token, expiresAt: expiresAt.toISOString() };
  }

  app.get('/admin/instructors', { schema: { response: { 200: teamResponseSchema } } }, (request) =>
    db
      .select({
        id: instructors.id,
        name: instructors.name,
        email: instructors.email,
        isAdmin: instructors.isAdmin,
        pending: isNull(instructors.passwordHash).mapWith(Boolean),
      })
      .from(instructors)
      .where(eq(instructors.studioId, request.studioId))
      // Invited first, then by name.
      .orderBy(sql`${instructors.passwordHash} is not null`, asc(instructors.name)),
  );

  app.post(
    '/admin/instructors',
    { schema: { body: inviteInputSchema, response: { 201: linkResponseSchema } } },
    async (request, reply) => {
      const [created] = await db
        .insert(instructors)
        .values({ studioId: request.studioId, email: request.body.email })
        .onConflictDoNothing({ target: instructors.email })
        .returning({ id: instructors.id });
      if (!created) {
        throw new AppError(409, 'EMAIL_TAKEN', 'Já existe um instrutor com este e-mail.');
      }
      return reply.code(201).send(await newLink(created.id, request.studioId));
    },
  );

  // Invited: a fresh invite link. Active: a link to set a new password.
  app.post(
    '/admin/instructors/:id/link',
    { schema: { params: idParams, response: { 200: linkResponseSchema } } },
    (request) => newLink(request.params.id, request.studioId),
  );

  // Hard delete (LGPD): sessions go with it; students and workouts keep a null instructor.
  app.delete('/admin/instructors/:id', { schema: { params: idParams } }, async (request, reply) => {
    if (request.params.id === request.instructor.id) {
      throw new AppError(400, 'VALIDATION', 'Você não pode remover a si mesmo.');
    }
    const [row] = await db
      .delete(instructors)
      .where(and(eq(instructors.id, request.params.id), eq(instructors.studioId, request.studioId)))
      .returning({ id: instructors.id });
    if (!row) {
      throw notFound();
    }
    return reply.code(204).send();
  });
};
