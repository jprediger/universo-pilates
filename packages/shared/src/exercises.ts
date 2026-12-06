import { z } from 'zod';
import { photoKeySchema, videoKeySchema } from './media';

export const categorySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
});
export type Category = z.infer<typeof categorySchema>;
export const categoriesResponseSchema = z.array(categorySchema);

/** Pilates apparatus, in the order the UI lists them. An exercise is done on exactly one. */
export const APPARATUS = [
  'cadillac',
  'reformer',
  'ladder_barrel',
  'chair',
  'mat',
  'aeropilates',
] as const;
export const apparatusSchema = z.enum(APPARATUS, { error: 'Escolha o aparelho.' });
export type Apparatus = z.infer<typeof apparatusSchema>;
export const APPARATUS_LABELS: Record<Apparatus, string> = {
  cadillac: 'Cadillac',
  reformer: 'Reformer',
  ladder_barrel: 'Ladder Barrel',
  chair: 'Chair',
  mat: 'Solo',
  aeropilates: 'Aeropilates',
};

/** Body of POST /exercises and PATCH /exercises/:id (PATCH replaces every field). */
export const exerciseInputSchema = z
  .object({
    name: z.string().trim().min(1, 'Informe o nome.').max(120, 'Nome longo demais.'),
    description: z.string().trim().max(4000, 'Descrição longa demais.'),
    apparatus: apparatusSchema,
    categoryIds: z.array(z.uuid()).max(20),
    photoKey: photoKeySchema.nullable(),
    videoKey: videoKeySchema.nullable(),
    posterKey: photoKeySchema.nullable(),
  })
  .refine((e) => (e.videoKey === null) === (e.posterKey === null), {
    message: 'Vídeo sem capa.',
    path: ['videoKey'],
  });
export type ExerciseInput = z.input<typeof exerciseInputSchema>;
export type ExerciseData = z.output<typeof exerciseInputSchema>;

export const exerciseListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(40).optional(),
  /** Comma-separated apparatus; an exercise on any of them matches. */
  apparatus: z
    .string()
    .max(200)
    .optional()
    .transform((s) => (s ? s.split(',') : []))
    .pipe(z.array(apparatusSchema)),
});

export const exerciseSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  photoKey: z.string().nullable(),
  videoKey: z.string().nullable(),
  posterKey: z.string().nullable(),
});
export type ExerciseSummary = z.infer<typeof exerciseSummarySchema>;
export const exerciseListResponseSchema = z.array(exerciseSummarySchema);

export const exerciseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  photoKey: z.string().nullable(),
  videoKey: z.string().nullable(),
  posterKey: z.string().nullable(),
  apparatus: apparatusSchema,
  categories: z.array(categorySchema),
  archived: z.boolean(),
});
export type Exercise = z.infer<typeof exerciseSchema>;
