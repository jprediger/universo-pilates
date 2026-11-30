import { arrayMove } from '@dnd-kit/sortable';
import { useQuery } from '@tanstack/react-query';
import {
  type Workout,
  type WorkoutData,
  type WorkoutExercise,
  workoutListResponseSchema,
  workoutSchema,
} from '@universo/shared';
import { z } from 'zod';
import { api } from './api';

export const workoutsKey = ['workouts'] as const;

/** The student's workouts, newest first: the first one is the current workout. */
export function useStudentWorkouts(studentId: string) {
  return useQuery({
    queryKey: [...workoutsKey, 'student', studentId],
    queryFn: () => api(`/students/${studentId}/workouts`, workoutListResponseSchema),
  });
}

export function useWorkout(id: string | undefined) {
  return useQuery({
    queryKey: [...workoutsKey, 'detail', id],
    queryFn: () => api(`/workouts/${id}`, workoutSchema),
    enabled: Boolean(id),
  });
}

export function saveWorkout(
  target: { workoutId: string } | { studentId: string },
  input: WorkoutData,
) {
  return 'workoutId' in target
    ? api(`/workouts/${target.workoutId}`, workoutSchema, { method: 'PATCH', json: input })
    : api(`/students/${target.studentId}/workouts`, workoutSchema, { method: 'POST', json: input });
}

export function duplicateWorkout(id: string, studentId: string) {
  return api(`/workouts/${id}/duplicate`, workoutSchema, { method: 'POST', json: { studentId } });
}

export function deleteWorkout(id: string) {
  return api(`/workouts/${id}`, z.undefined(), { method: 'DELETE' });
}

/** An exercise in the builder; `key` tells apart two copies of the same exercise. */
type BuilderExercise = Pick<WorkoutExercise, 'exerciseId' | 'name' | 'photoKey' | 'archived'>;
export type BuilderItem = BuilderExercise & { key: string };
export interface BuilderState {
  notes: string;
  items: BuilderItem[];
}

// A counter, not crypto.randomUUID: that needs a secure context (phones on the dev LAN don't have one).
let nextKey = 0;
export const toBuilderItem = (exercise: BuilderExercise): BuilderItem => ({
  ...exercise,
  key: String(nextKey++),
});

/** Moves the item with `activeKey` to where `overKey` is (a drag-and-drop end). */
export function moveItem(items: BuilderItem[], activeKey: string, overKey: string) {
  const from = items.findIndex((i) => i.key === activeKey);
  const to = items.findIndex((i) => i.key === overKey);
  return from < 0 || to < 0 || from === to ? items : arrayMove(items, from, to);
}

/** Builder state for editing `workout` (its archived exercises may stay). */
export const builderFrom = (workout: Workout): BuilderState => ({
  notes: workout.notes,
  items: workout.exercises.map(toBuilderItem),
});

/** A new workout starts as a copy of the latest one, minus archived exercises. */
export const copyLatest = (latest: Workout | undefined): BuilderState =>
  latest
    ? builderFrom({ ...latest, exercises: latest.exercises.filter((e) => !e.archived) })
    : { notes: '', items: [] };

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
export const formatWorkoutDate = (iso: string) => dateFormat.format(new Date(iso));

export const exerciseCount = (n: number) => (n === 1 ? '1 exercício' : `${n} exercícios`);
