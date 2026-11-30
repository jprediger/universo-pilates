import {
  categoriesResponseSchema,
  type Exercise,
  type ExerciseData,
  exerciseInputSchema,
  exerciseListQuerySchema,
  exerciseListResponseSchema,
  exerciseSchema,
} from '@universo/shared';
import { and, asc, eq, ilike, inArray, isNull, or, type SQL } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Db } from '../db';
import { AppError, notFound } from '../errors';
import { mediaExists } from '../media/routes';
import { categories, exerciseCategories, exercises } from '../schema';

export interface ExerciseOptions {
  db: Db;
  mediaDir: string;
}

const idParams = z.object({ id: z.uuid() });

/** Seed exercises plus the studio's own. */
const visibleTo = (studioId: string) =>
  or(isNull(exercises.studioId), eq(exercises.studioId, studioId)) as SQL;

/** Escapes LIKE wildcards so a search for `50%` matches literally. */
export const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

/** The exercise as the studio sees it; throws 404 if it doesn't exist or isn't visible. */
async function loadExercise(db: Db, id: string, studioId: string): Promise<Exercise> {
  const [row] = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.id, id), visibleTo(studioId)));
  if (!row) {
    throw notFound();
  }
  const cats = await db
    .select({ id: categories.id, slug: categories.slug, name: categories.name })
    .from(exerciseCategories)
    .innerJoin(categories, eq(exerciseCategories.categoryId, categories.id))
    .where(eq(exerciseCategories.exerciseId, id))
    .orderBy(asc(categories.name));
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    photoKey: row.photoKey,
    videoKey: row.videoKey,
    posterKey: row.posterKey,
    categories: cats,
    editable: row.studioId !== null && row.archivedAt === null,
    archived: row.archivedAt !== null,
  };
}

/** Rejects unknown categories and media that isn't an existing upload of this studio. */
async function checkReferences(db: Db, mediaDir: string, studioId: string, input: ExerciseData) {
  const ids = [...new Set(input.categoryIds)];
  if (ids.length > 0) {
    const found = await db
      .select({ id: categories.id })
      .from(categories)
      .where(inArray(categories.id, ids));
    if (found.length !== ids.length) {
      throw new AppError(400, 'VALIDATION', 'Categoria inválida.');
    }
  }
  const files = [
    input.photoKey && `${input.photoKey}-display.webp`,
    input.posterKey && `${input.posterKey}-display.webp`,
    input.videoKey,
  ].filter((f): f is string => Boolean(f));
  for (const file of files) {
    if (!file.startsWith(`${studioId}/`) || !(await mediaExists(mediaDir, file))) {
      throw new AppError(400, 'VALIDATION', 'Arquivo de mídia inválido. Envie-o novamente.');
    }
  }
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

async function replaceCategories(tx: Tx, exerciseId: string, categoryIds: string[]) {
  await tx.delete(exerciseCategories).where(eq(exerciseCategories.exerciseId, exerciseId));
  const unique = [...new Set(categoryIds)];
  if (unique.length > 0) {
    await tx
      .insert(exerciseCategories)
      .values(unique.map((categoryId) => ({ exerciseId, categoryId })));
  }
}

/** Category and exercise routes; register inside the authenticated scope. */
export const exerciseRoutes: FastifyPluginAsyncZod<ExerciseOptions> = async (
  app,
  { db, mediaDir },
) => {
  app.get('/categories', { schema: { response: { 200: categoriesResponseSchema } } }, () =>
    db
      .select({ id: categories.id, slug: categories.slug, name: categories.name })
      .from(categories)
      .orderBy(asc(categories.name)),
  );

  app.get(
    '/exercises',
    {
      schema: {
        querystring: exerciseListQuerySchema,
        response: { 200: exerciseListResponseSchema },
      },
    },
    async (request) => {
      const { q, category } = request.query;
      const filters: (SQL | undefined)[] = [
        visibleTo(request.studioId),
        isNull(exercises.archivedAt),
      ];
      if (q) {
        filters.push(ilike(exercises.name, `%${escapeLike(q)}%`));
      }
      if (category) {
        filters.push(
          inArray(
            exercises.id,
            db
              .select({ id: exerciseCategories.exerciseId })
              .from(exerciseCategories)
              .innerJoin(categories, eq(exerciseCategories.categoryId, categories.id))
              .where(eq(categories.slug, category)),
          ),
        );
      }
      return db
        .select({ id: exercises.id, name: exercises.name, photoKey: exercises.photoKey })
        .from(exercises)
        .where(and(...filters))
        .orderBy(asc(exercises.name));
    },
  );

  // Archived exercises stay readable: old workouts still show them.
  app.get(
    '/exercises/:id',
    { schema: { params: idParams, response: { 200: exerciseSchema } } },
    (request) => loadExercise(db, request.params.id, request.studioId),
  );

  app.post(
    '/exercises',
    { schema: { body: exerciseInputSchema, response: { 201: exerciseSchema } } },
    async (request, reply) => {
      const { categoryIds, ...fields } = request.body;
      await checkReferences(db, mediaDir, request.studioId, request.body);
      const id = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(exercises)
          .values({ ...fields, studioId: request.studioId })
          .returning({ id: exercises.id });
        if (!row) {
          throw new Error('Exercise insert returned no row');
        }
        await replaceCategories(tx, row.id, categoryIds);
        return row.id;
      });
      return reply.code(201).send(await loadExercise(db, id, request.studioId));
    },
  );

  app.patch(
    '/exercises/:id',
    { schema: { params: idParams, body: exerciseInputSchema, response: { 200: exerciseSchema } } },
    async (request) => {
      const { id } = request.params;
      const { categoryIds, ...fields } = request.body;
      await checkReferences(db, mediaDir, request.studioId, request.body);
      // Seed exercises (studio_id NULL), other studios' and archived ones never match: 404.
      await db.transaction(async (tx) => {
        const [row] = await tx
          .update(exercises)
          .set({ ...fields, updatedAt: new Date() })
          .where(
            and(
              eq(exercises.id, id),
              eq(exercises.studioId, request.studioId),
              isNull(exercises.archivedAt),
            ),
          )
          .returning({ id: exercises.id });
        if (!row) {
          throw notFound();
        }
        await replaceCategories(tx, id, categoryIds);
      });
      return loadExercise(db, id, request.studioId);
    },
  );

  app.post('/exercises/:id/archive', { schema: { params: idParams } }, async (request, reply) => {
    const [row] = await db
      .update(exercises)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(exercises.id, request.params.id),
          eq(exercises.studioId, request.studioId),
          isNull(exercises.archivedAt),
        ),
      )
      .returning({ id: exercises.id });
    if (!row) {
      throw notFound();
    }
    return reply.code(204).send();
  });
};
