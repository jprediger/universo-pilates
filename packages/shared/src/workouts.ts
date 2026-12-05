import { z } from 'zod';
import { apparatusSchema } from './exercises';
import { localIsoDate } from './students';

/** The class date, `YYYY-MM-DD`: from 2000 up to a year ahead (workouts may be built in advance). */
export const workoutDateSchema = z.iso
  .date('Informe a data da aula.')
  .refine((d) => d >= '2000-01-01', 'Data inválida.')
  .refine((d) => {
    const now = new Date();
    return d <= localIsoDate(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));
  }, 'A data pode ser no máximo um ano à frente.');

/**
 * Body of POST /students/:id/workouts and PATCH /workouts/:id (PATCH replaces the date, notes and
 * the whole ordered list). The same exercise may appear more than once.
 */
export const workoutInputSchema = z.object({
  date: workoutDateSchema,
  /** Who conducts the class: an instructor of the studio. */
  instructorId: z.uuid('Informe o instrutor.'),
  notes: z.string().trim().max(4000, 'Texto longo demais.'),
  /** Apparatus the class uses (filters the exercise picker); empty means any. */
  apparatus: z.array(apparatusSchema).max(20),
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
  date: z.iso.date(),
  createdAt: z.iso.datetime({ offset: true }),
  exerciseCount: z.number().int(),
  /** The first few exercise names, in order (see `exerciseCount` for the total). */
  exerciseNames: z.array(z.string()),
  notes: z.string(),
  /** Null for workouts without one or whose instructor was removed. */
  instructorName: z.string().nullable(),
});
export type WorkoutSummary = z.infer<typeof workoutSummarySchema>;
/** Latest class date first (then newest created): the first item is the current workout. */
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
  date: z.iso.date(),
  notes: z.string(),
  instructorId: z.uuid().nullable(),
  instructorName: z.string().nullable(),
  apparatus: z.array(apparatusSchema),
  createdAt: z.iso.datetime({ offset: true }),
  exercises: z.array(workoutExerciseSchema),
});
export type Workout = z.infer<typeof workoutSchema>;
