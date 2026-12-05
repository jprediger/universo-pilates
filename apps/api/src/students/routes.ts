import {
  studentInputSchema,
  studentListQuerySchema,
  studentListResponseSchema,
  studentSchema,
} from '@universo/shared';
import { and, asc, eq, ilike, type SQL } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { type Db, escapeLike } from '../db';
import { notFound } from '../errors';
import { checkInstructor } from '../instructors/routes';
import { students } from '../schema';

export interface StudentOptions {
  db: Db;
}

const idParams = z.object({ id: z.uuid() });

const detailColumns = {
  id: students.id,
  name: students.name,
  phone: students.phone,
  birthDate: students.birthDate,
  notes: students.notes,
  healthNotes: students.healthNotes,
  responsibleInstructorId: students.responsibleInstructorId,
};

/** Student routes; register inside the authenticated scope. Other studios' students are 404. */
export const studentRoutes: FastifyPluginAsyncZod<StudentOptions> = async (app, { db }) => {
  const ofStudio = (id: string, studioId: string) =>
    and(eq(students.id, id), eq(students.studioId, studioId));

  app.get(
    '/students',
    {
      schema: { querystring: studentListQuerySchema, response: { 200: studentListResponseSchema } },
    },
    (request) => {
      const filters: (SQL | undefined)[] = [eq(students.studioId, request.studioId)];
      if (request.query.q) {
        filters.push(ilike(students.name, `%${escapeLike(request.query.q)}%`));
      }
      // No notes or health notes in the list (LGPD).
      return db
        .select({ id: students.id, name: students.name, phone: students.phone })
        .from(students)
        .where(and(...filters))
        .orderBy(asc(students.name));
    },
  );

  app.get(
    '/students/:id',
    { schema: { params: idParams, response: { 200: studentSchema } } },
    async (request) => {
      const [row] = await db
        .select(detailColumns)
        .from(students)
        .where(ofStudio(request.params.id, request.studioId));
      if (!row) {
        throw notFound();
      }
      return row;
    },
  );

  app.post(
    '/students',
    { schema: { body: studentInputSchema, response: { 201: studentSchema } } },
    async (request, reply) => {
      await checkInstructor(db, request.body.responsibleInstructorId, request.studioId);
      const [row] = await db
        .insert(students)
        .values({ ...request.body, studioId: request.studioId })
        .returning(detailColumns);
      if (!row) {
        throw new Error('Student insert returned no row');
      }
      return reply.code(201).send(row);
    },
  );

  app.patch(
    '/students/:id',
    { schema: { params: idParams, body: studentInputSchema, response: { 200: studentSchema } } },
    async (request) => {
      await checkInstructor(db, request.body.responsibleInstructorId, request.studioId);
      const [row] = await db
        .update(students)
        .set({ ...request.body, updatedAt: new Date() })
        .where(ofStudio(request.params.id, request.studioId))
        .returning(detailColumns);
      if (!row) {
        throw notFound();
      }
      return row;
    },
  );

  // Hard delete (LGPD); the student's workouts go with it (cascade, deliverable 5).
  app.delete('/students/:id', { schema: { params: idParams } }, async (request, reply) => {
    const [row] = await db
      .delete(students)
      .where(ofStudio(request.params.id, request.studioId))
      .returning({ id: students.id });
    if (!row) {
      throw notFound();
    }
    return reply.code(204).send();
  });
};
