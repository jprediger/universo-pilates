import { z } from 'zod';

/**
 * Body of POST /students/:id/workouts and PATCH /workouts/:id (PATCH replaces notes and the
 * whole ordered list). The same exercise may appear more than once.
 */
export const workoutInputSchema = z.object({
  notes: z.string().trim().max(4000, 'Texto longo demais.'),
  exerciseIds: z
    .array(z.uuid())
    .min(1, 'Adicione pelo menos um exercício.')
    .max(100, 'Exercícios demais.'),
});
export type WorkoutData = z.output<typeof workoutInputSchema>;

/** Body of POST /workouts/:id/duplicate. */
export const workoutDuplicateSchema = z.object({ studentId: z.uuid() });

export const workoutSummarySchema = z.object({
  id: z.uuid(),
  createdAt: z.iso.datetime({ offset: true }),
  exerciseCount: z.number().int(),
});
export type WorkoutSummary = z.infer<typeof workoutSummarySchema>;
/** Newest first: the first item is the student's current workout. */
export const workoutListResponseSchema = z.array(workoutSummarySchema);

export const workoutExerciseSchema = z.object({
  exerciseId: z.uuid(),
  name: z.string(),
  description: z.string(),
  photoKey: z.string().nullable(),
  videoKey: z.string().nullable(),
  posterKey: z.string().nullable(),
  // Archived exercises stay in existing workouts, but are out of the library.
  archived: z.boolean(),
});
export type WorkoutExercise = z.infer<typeof workoutExerciseSchema>;

export const workoutSchema = z.object({
  id: z.uuid(),
  studentId: z.uuid(),
  notes: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  exercises: z.array(workoutExerciseSchema),
});
export type Workout = z.infer<typeof workoutSchema>;
