import {
  type Workout,
  workoutDuplicateSchema,
  workoutInputSchema,
  workoutListResponseSchema,
  workoutSchema,
} from '@universo/shared';
import { and, asc, count, desc, eq, getTableColumns, inArray, lt } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Db } from '../db';
import { AppError, notFound } from '../errors';
import { checkInstructor } from '../instructors/routes';
import { exercises, instructors, students, workoutExercises, workouts } from '../schema';
import { exerciseIdsError } from './exercise-ids';

export interface WorkoutOptions {
  db: Db;
}

const idParams = z.object({ id: z.uuid() });
/** How many exercise names each item of the workout list carries. */
const LIST_NAMES = 4;

async function studentExists(db: Db, id: string, studioId: string) {
  const [row] = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.id, id), eq(students.studioId, studioId)));
  return Boolean(row);
}

/** The workout with its exercises in order; throws 404 if it isn't the studio's. */
async function loadWorkout(db: Db, id: string, studioId: string): Promise<Workout> {
  const [row] = await db
    .select({ ...getTableColumns(workouts), instructorName: instructors.name })
    .from(workouts)
    .leftJoin(instructors, eq(workouts.instructorId, instructors.id))
    .where(and(eq(workouts.id, id), eq(workouts.studioId, studioId)));
  if (!row) {
    throw notFound();
  }
  const items = await db
    .select({
      exerciseId: exercises.id,
      name: exercises.name,
      description: exercises.description,
      photoKey: exercises.photoKey,
      videoKey: exercises.videoKey,
      posterKey: exercises.posterKey,
      archivedAt: exercises.archivedAt,
    })
    .from(workoutExercises)
    .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
    .where(eq(workoutExercises.workoutId, id))
    .orderBy(asc(workoutExercises.position));
  return {
    id: row.id,
    studentId: row.studentId,
    date: row.date,
    notes: row.notes,
    instructorId: row.instructorId,
    instructorName: row.instructorName,
    apparatus: row.apparatus,
    createdAt: row.createdAt.toISOString(),
    exercises: items.map(({ archivedAt, ...e }) => ({ ...e, archived: archivedAt !== null })),
  };
}

/** Throws 400 unless every id is an exercise of the studio (see `exerciseIdsError`). */
async function checkExercises(db: Db, studioId: string, ids: string[], kept = new Set<string>()) {
  const found = await db
    .select({ id: exercises.id, archivedAt: exercises.archivedAt })
    .from(exercises)
    .where(and(inArray(exercises.id, [...new Set(ids)]), eq(exercises.studioId, studioId)));
  const error = exerciseIdsError(
    ids,
    found.map((e) => ({ id: e.id, archived: e.archivedAt !== null })),
    kept,
  );
  if (error) {
    throw new AppError(400, 'VALIDATION', error);
  }
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

async function insertWorkout(
  tx: Tx,
  values: typeof workouts.$inferInsert,
  exerciseIds: string[],
): Promise<string> {
  const [row] = await tx.insert(workouts).values(values).returning({ id: workouts.id });
  if (!row) {
    throw new Error('Workout insert returned no row');
  }
  await insertExercises(tx, row.id, exerciseIds);
  return row.id;
}

const insertExercises = (tx: Tx, workoutId: string, exerciseIds: string[]) =>
  tx
    .insert(workoutExercises)
    .values(exerciseIds.map((exerciseId, position) => ({ workoutId, position, exerciseId })));

/** Workout routes; register inside the authenticated scope. Other studios' data is 404. */
export const workoutRoutes: FastifyPluginAsyncZod<WorkoutOptions> = async (app, { db }) => {
  app.get(
    '/students/:id/workouts',
    { schema: { params: idParams, response: { 200: workoutListResponseSchema } } },
    async (request) => {
      if (!(await studentExists(db, request.params.id, request.studioId))) {
        throw notFound();
      }
      const rows = await db
        .select({
          id: workouts.id,
          date: workouts.date,
          createdAt: workouts.createdAt,
          notes: workouts.notes,
          instructorName: instructors.name,
          exerciseCount: count(workoutExercises.position),
        })
        .from(workouts)
        .leftJoin(instructors, eq(workouts.instructorId, instructors.id))
        .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
        .where(
          and(eq(workouts.studentId, request.params.id), eq(workouts.studioId, request.studioId)),
        )
        .groupBy(workouts.id, instructors.name)
        .orderBy(desc(workouts.date), desc(workouts.createdAt));
      // Positions are 0..n-1 (see insertExercises), so `< 4` is the first four.
      const names = rows.length
        ? await db
            .select({ workoutId: workoutExercises.workoutId, name: exercises.name })
            .from(workoutExercises)
            .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
            .where(
              and(
                inArray(
                  workoutExercises.workoutId,
                  rows.map((r) => r.id),
                ),
                lt(workoutExercises.position, LIST_NAMES),
              ),
            )
            .orderBy(asc(workoutExercises.position))
        : [];
      return rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        exerciseNames: names.filter((n) => n.workoutId === r.id).map((n) => n.name),
      }));
    },
  );

  app.post(
    '/students/:id/workouts',
    {
      schema: { params: idParams, body: workoutInputSchema, response: { 201: workoutSchema } },
    },
    async (request, reply) => {
      const { studioId } = request;
      if (!(await studentExists(db, request.params.id, studioId))) {
        throw notFound();
      }
      await checkExercises(db, studioId, request.body.exerciseIds);
      await checkInstructor(db, request.body.instructorId, studioId);
      const id = await db.transaction((tx) =>
        insertWorkout(
          tx,
          {
            studioId,
            studentId: request.params.id,
            createdBy: request.instructor.id,
            instructorId: request.body.instructorId,
            date: request.body.date,
            notes: request.body.notes,
            apparatus: request.body.apparatus,
          },
          request.body.exerciseIds,
        ),
      );
      return reply.code(201).send(await loadWorkout(db, id, studioId));
    },
  );

  app.get(
    '/workouts/:id',
    { schema: { params: idParams, response: { 200: workoutSchema } } },
    (request) => loadWorkout(db, request.params.id, request.studioId),
  );

  app.patch(
    '/workouts/:id',
    { schema: { params: idParams, body: workoutInputSchema, response: { 200: workoutSchema } } },
    async (request) => {
      const { id } = request.params;
      const { studioId } = request;
      const current = await loadWorkout(db, id, studioId);
      await checkExercises(
        db,
        studioId,
        request.body.exerciseIds,
        new Set(current.exercises.map((e) => e.exerciseId)),
      );
      await checkInstructor(db, request.body.instructorId, studioId);
      await db.transaction(async (tx) => {
        await tx
          .update(workouts)
          .set({
            date: request.body.date,
            instructorId: request.body.instructorId,
            notes: request.body.notes,
            apparatus: request.body.apparatus,
            updatedAt: new Date(),
          })
          .where(and(eq(workouts.id, id), eq(workouts.studioId, studioId)));
        await tx.delete(workoutExercises).where(eq(workoutExercises.workoutId, id));
        await insertExercises(tx, id, request.body.exerciseIds);
      });
      return loadWorkout(db, id, studioId);
    },
  );

  app.delete('/workouts/:id', { schema: { params: idParams } }, async (request, reply) => {
    const [row] = await db
      .delete(workouts)
      .where(and(eq(workouts.id, request.params.id), eq(workouts.studioId, request.studioId)))
      .returning({ id: workouts.id });
    if (!row) {
      throw notFound();
    }
    return reply.code(204).send();
  });

  // An exact copy (class date and archived exercises included) for another student of the same studio.
  app.post(
    '/workouts/:id/duplicate',
    {
      schema: { params: idParams, body: workoutDuplicateSchema, response: { 201: workoutSchema } },
    },
    async (request, reply) => {
      const { studioId } = request;
      const source = await loadWorkout(db, request.params.id, studioId);
      if (!(await studentExists(db, request.body.studentId, studioId))) {
        throw new AppError(400, 'VALIDATION', 'Aluno inválido.');
      }
      if (request.body.studentId === source.studentId) {
        throw new AppError(400, 'VALIDATION', 'Escolha outro aluno.');
      }
      const id = await db.transaction((tx) =>
        insertWorkout(
          tx,
          {
            studioId,
            studentId: request.body.studentId,
            createdBy: request.instructor.id,
            instructorId: source.instructorId,
            date: source.date,
            notes: source.notes,
            apparatus: source.apparatus,
          },
          source.exercises.map((e) => e.exerciseId),
        ),
      );
      return reply.code(201).send(await loadWorkout(db, id, studioId));
    },
  );
};
