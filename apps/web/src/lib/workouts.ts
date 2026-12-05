import { useQuery } from '@tanstack/react-query';
import {
  type Apparatus,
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
  date: string;
  /** Who conducts the class; null means "the logged-in instructor". */
  instructorId: string | null;
  notes: string;
  apparatus: Apparatus[];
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
  if (from < 0 || to < 0 || from === to) {
    return items;
  }
  // Not dnd-kit's arrayMove: importing it would pull dnd-kit into every page using this file.
  const moved = items.slice();
  moved.splice(to, 0, ...moved.splice(from, 1));
  return moved;
}

/** Builder state for editing `workout` (its archived exercises may stay). */
export const builderFrom = (workout: Workout): BuilderState => ({
  date: workout.date,
  instructorId: workout.instructorId,
  notes: workout.notes,
  apparatus: workout.apparatus,
  items: workout.exercises.map(toBuilderItem),
});

/**
 * A new workout (class on `today`) starts as a copy of the latest one, minus archived exercises;
 * the class instructor is not copied.
 */
export const copyLatest = (latest: Workout | undefined, today: string): BuilderState =>
  latest
    ? {
        ...builderFrom({ ...latest, exercises: latest.exercises.filter((e) => !e.archived) }),
        date: today,
        instructorId: null,
      }
    : { date: today, instructorId: null, notes: '', apparatus: [], items: [] };

// Class dates are calendar dates (`YYYY-MM-DD`): handled as UTC midnights so no time zone or DST
// change shifts them.
const parts = (date: string) => date.split('-').map(Number) as [number, number, number];
const utcDay = (date: string) => {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d));
};
const pad = (n: number) => String(n).padStart(2, '0');

/** `dd/mm/yyyy` */
export const formatWorkoutDate = (date: string) => {
  const [y, m, d] = parts(date);
  return `${pad(d)}/${pad(m)}/${y}`;
};

/** "Hoje", "Amanhã", "Ontem", "Em 3 dias", "Há 7 dias". */
export function relativeDayLabel(date: string, today: string) {
  const days = Math.round((utcDay(date).getTime() - utcDay(today).getTime()) / 86_400_000);
  if (days === 0) {
    return 'Hoje';
  }
  if (days === 1) {
    return 'Amanhã';
  }
  if (days === -1) {
    return 'Ontem';
  }
  return days > 0 ? `Em ${days} dias` : `Há ${-days} dias`;
}

const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** "Qui, 03/12"; the year is added when it isn't the current one ("Qua, 31/12/2025"). */
export function cardDateLabel(date: string, today: string) {
  const [y, m, d] = parts(date);
  const year = y === parts(today)[0] ? '' : `/${y}`;
  return `${weekdays[utcDay(date).getUTCDay()]}, ${pad(d)}/${pad(m)}${year}`;
}
