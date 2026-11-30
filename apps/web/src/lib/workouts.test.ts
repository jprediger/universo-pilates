import type { Workout, WorkoutExercise } from '@universo/shared';
import { describe, expect, it } from 'vitest';
import { builderFrom, copyLatest, moveItem, toBuilderItem } from './workouts';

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
  notes: 'Respiração',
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
    expect(ids(state.items)).toEqual(['a', 'b']);
  });
});

describe('copyLatest', () => {
  it('starts empty when the student has no workout', () => {
    expect(copyLatest(undefined)).toEqual({ notes: '', items: [] });
  });

  it('copies notes and exercises in order, dropping archived ones', () => {
    const state = copyLatest(workout([ex('a'), ex('b', true), ex('c'), ex('a')]));
    expect(state.notes).toBe('Respiração');
    expect(ids(state.items)).toEqual(['a', 'c', 'a']);
    expect(new Set(state.items.map((i) => i.key)).size).toBe(3);
  });
});
