import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { workoutDuplicateSchema, workoutInputSchema } from './workouts';

const a = '0b9a4b55-5d0e-4e0c-9d6c-0d2f4a1b9c11';
const b = '7c1f2a33-8e4d-4b6a-a1c2-3d4e5f607182';

const date = '2026-11-30';
const instructorId = '3f9c2d1e-4b5a-4c6d-8e7f-a0b1c2d3e4f5';

describe('workoutInputSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 30, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('trims the notes and keeps the exercise order, repeats included', () => {
    const workout = workoutInputSchema.parse({
      date,
      instructorId,
      apparatus: ['reformer', 'chair'],
      notes: '  Foco na respiração. ',
      exerciseIds: [b, a, b],
    });
    expect(workout).toEqual({
      date,
      instructorId,
      apparatus: ['reformer', 'chair'],
      notes: 'Foco na respiração.',
      exerciseIds: [b, a, b],
    });
  });

  it('requires the instructor who conducts the class', () => {
    const result = workoutInputSchema.safeParse({
      date,
      notes: '',
      apparatus: [],
      exerciseIds: [a],
    });
    expect(result.error?.issues[0]?.message).toBe('Informe o instrutor.');
  });

  it('accepts class dates from 2000 up to a year ahead', () => {
    for (const d of ['2000-01-01', '2026-11-29', '2026-12-01', '2027-11-30']) {
      expect(
        workoutInputSchema.safeParse({
          date: d,
          instructorId,
          notes: '',
          apparatus: [],
          exerciseIds: [a],
        }).success,
      ).toBe(true);
    }
  });

  it('rejects dates out of bounds, malformed or missing', () => {
    for (const d of ['1999-12-31', '2027-12-01', '2026-02-29', '30/11/2026', '', undefined]) {
      expect(
        workoutInputSchema.safeParse({
          date: d,
          instructorId,
          notes: '',
          apparatus: [],
          exerciseIds: [a],
        }).success,
      ).toBe(false);
    }
  });

  it('requires at least one exercise, with a pt-BR message', () => {
    const result = workoutInputSchema.safeParse({
      date,
      instructorId,
      notes: '',
      apparatus: [],
      exerciseIds: [],
    });
    expect(result.error?.issues[0]?.message).toBe('Adicione pelo menos um exercício.');
  });

  it('rejects ids that are not uuids', () => {
    expect(
      workoutInputSchema.safeParse({
        date,
        instructorId,
        notes: '',
        apparatus: [],
        exerciseIds: ['1'],
      }).success,
    ).toBe(false);
  });

  it('limits the notes and the list length', () => {
    expect(
      workoutInputSchema.safeParse({
        date,
        instructorId,
        apparatus: [],
        notes: 'x'.repeat(4001),
        exerciseIds: [a],
      }).success,
    ).toBe(false);
    expect(
      workoutInputSchema.safeParse({
        date,
        instructorId,
        apparatus: [],
        notes: '',
        exerciseIds: Array(101).fill(a),
      }).success,
    ).toBe(false);
  });
});

describe('workoutDuplicateSchema', () => {
  it('requires a student uuid', () => {
    expect(workoutDuplicateSchema.safeParse({ studentId: a }).success).toBe(true);
    expect(workoutDuplicateSchema.safeParse({ studentId: 'x' }).success).toBe(false);
  });
});
