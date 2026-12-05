import type { Workout, WorkoutExercise } from '@universo/shared';
import { describe, expect, it } from 'vitest';
import {
  builderFrom,
  cardDateLabel,
  copyLatest,
  formatWorkoutDate,
  moveItem,
  relativeDayLabel,
  toBuilderItem,
} from './workouts';

const ex = (exerciseId: string, archived = false): WorkoutExercise => ({
  exerciseId,
  name: `Exercício ${exerciseId}`,
  description: '',
  photoKey: null,
  videoKey: null,
  posterKey: null,
  archived,
});

const workout = (exercises: WorkoutExercise[]): Workout => ({
  id: '0b9a4b55-5d0e-4e0c-9d6c-0d2f4a1b9c11',
  studentId: '7c1f2a33-8e4d-4b6a-a1c2-3d4e5f607182',
  date: '2026-11-28',
  notes: 'Respiração',
  instructorId: '3f9c2d1e-4b5a-4c6d-8e7f-a0b1c2d3e4f5',
  instructorName: 'Bia',
  apparatus: ['reformer', 'chair'],
  createdAt: '2026-11-30T12:00:00.000Z',
  exercises,
});

const ids = (items: { exerciseId: string }[]) => items.map((i) => i.exerciseId);

describe('toBuilderItem', () => {
  it('gives each item its own key, even for the same exercise', () => {
    const a = toBuilderItem(ex('a'));
    const b = toBuilderItem(ex('a'));
    expect(a.key).not.toBe(b.key);
  });
});

describe('moveItem', () => {
  const items = [ex('a'), ex('b'), ex('a'), ex('c')].map(toBuilderItem);
  const keys = items.map((i) => i.key);

  it('moves an item down and up by key', () => {
    expect(ids(moveItem(items, keys[0] ?? '', keys[3] ?? ''))).toEqual(['b', 'a', 'c', 'a']);
    expect(ids(moveItem(items, keys[3] ?? '', keys[1] ?? ''))).toEqual(['a', 'c', 'b', 'a']);
  });

  it('moves the dragged copy, not another copy of the same exercise', () => {
    const moved = moveItem(items, keys[2] ?? '', keys[0] ?? '');
    expect(moved.map((i) => i.key)).toEqual([keys[2], keys[0], keys[1], keys[3]]);
  });

  it('returns the same list for unknown keys or no move', () => {
    expect(moveItem(items, 'x', keys[0] ?? '')).toBe(items);
    expect(moveItem(items, keys[1] ?? '', keys[1] ?? '')).toBe(items);
  });
});

describe('builderFrom', () => {
  it('keeps every exercise of the workout being edited, archived included', () => {
    const state = builderFrom(workout([ex('a'), ex('b', true)]));
    expect(state.notes).toBe('Respiração');
    expect(state.date).toBe('2026-11-28');
    expect(state.instructorId).toBe('3f9c2d1e-4b5a-4c6d-8e7f-a0b1c2d3e4f5');
    expect(ids(state.items)).toEqual(['a', 'b']);
  });
});

describe('copyLatest', () => {
  it('starts empty when the student has no workout', () => {
    expect(copyLatest(undefined, '2026-11-30')).toEqual({
      date: '2026-11-30',
      instructorId: null,
      notes: '',
      apparatus: [],
      items: [],
    });
  });

  it('copies notes and exercises in order, dropping archived ones and the instructor', () => {
    const state = copyLatest(workout([ex('a'), ex('b', true), ex('c'), ex('a')]), '2026-11-30');
    expect(state.date).toBe('2026-11-30');
    expect(state.instructorId).toBeNull();
    expect(state.notes).toBe('Respiração');
    expect(state.apparatus).toEqual(['reformer', 'chair']);
    expect(ids(state.items)).toEqual(['a', 'c', 'a']);
    expect(new Set(state.items.map((i) => i.key)).size).toBe(3);
  });
});

describe('relativeDayLabel', () => {
  it('names today and its neighbours', () => {
    expect(relativeDayLabel('2026-11-30', '2026-11-30')).toBe('Hoje');
    expect(relativeDayLabel('2026-12-01', '2026-11-30')).toBe('Amanhã');
    expect(relativeDayLabel('2026-11-29', '2026-11-30')).toBe('Ontem');
  });

  it('counts calendar days across month and year boundaries', () => {
    expect(relativeDayLabel('2026-12-03', '2026-11-30')).toBe('Em 3 dias');
    expect(relativeDayLabel('2026-12-25', '2027-01-01')).toBe('Há 7 dias');
    expect(relativeDayLabel('2028-03-01', '2028-02-28')).toBe('Em 2 dias');
  });

  it('ignores daylight saving changes', () => {
    // Brazil's last DST ended on 2019-02-17; Europe/US-style 23h/25h days don't matter either.
    expect(relativeDayLabel('2019-02-18', '2019-02-16')).toBe('Em 2 dias');
    expect(relativeDayLabel('2026-03-30', '2026-03-28')).toBe('Em 2 dias');
  });
});

describe('cardDateLabel', () => {
  it('shows weekday and day/month in the current year', () => {
    expect(cardDateLabel('2026-12-03', '2026-11-30')).toBe('Qui, 03/12');
    expect(cardDateLabel('2026-01-04', '2026-11-30')).toBe('Dom, 04/01');
  });

  it('adds the year when it is not the current one', () => {
    expect(cardDateLabel('2025-12-31', '2026-01-01')).toBe('Qua, 31/12/2025');
    expect(cardDateLabel('2027-01-02', '2026-12-30')).toBe('Sáb, 02/01/2027');
  });
});

describe('formatWorkoutDate', () => {
  it('formats a class date without time zone shifts', () => {
    expect(formatWorkoutDate('2026-01-01')).toBe('01/01/2026');
  });
});
