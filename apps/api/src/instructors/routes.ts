import { instructorListResponseSchema } from '@universo/shared';
import { and, asc, eq } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { Db } from '../db';
import { AppError } from '../errors';
import { instructors } from '../schema';

export interface InstructorOptions {
  db: Db;
}

/** Throws 400 unless `id` is null or an instructor of the studio. */
export async function checkInstructor(db: Db, id: string | null, studioId: string) {
  if (id === null) {
    return;
  }
  const [row] = await db
    .select({ id: instructors.id })
    .from(instructors)
    .where(and(eq(instructors.id, id), eq(instructors.studioId, studioId)));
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
        .where(eq(instructors.studioId, request.studioId))
        .orderBy(asc(instructors.name)),
  );
};
