import { describe, expect, it } from 'vitest';
import { workoutDuplicateSchema, workoutInputSchema } from './workouts';

const a = '0b9a4b55-5d0e-4e0c-9d6c-0d2f4a1b9c11';
const b = '7c1f2a33-8e4d-4b6a-a1c2-3d4e5f607182';

describe('workoutInputSchema', () => {
  it('trims the notes and keeps the exercise order, repeats included', () => {
    const workout = workoutInputSchema.parse({
      notes: '  Foco na respiração. ',
      exerciseIds: [b, a, b],
    });
    expect(workout).toEqual({ notes: 'Foco na respiração.', exerciseIds: [b, a, b] });
  });

  it('requires at least one exercise, with a pt-BR message', () => {
    const result = workoutInputSchema.safeParse({ notes: '', exerciseIds: [] });
    expect(result.error?.issues[0]?.message).toBe('Adicione pelo menos um exercício.');
  });

  it('rejects ids that are not uuids', () => {
    expect(workoutInputSchema.safeParse({ notes: '', exerciseIds: ['1'] }).success).toBe(false);
  });

  it('limits the notes and the list length', () => {
    expect(
      workoutInputSchema.safeParse({ notes: 'x'.repeat(4001), exerciseIds: [a] }).success,
    ).toBe(false);
    expect(
      workoutInputSchema.safeParse({ notes: '', exerciseIds: Array(101).fill(a) }).success,
    ).toBe(false);
  });
});

describe('workoutDuplicateSchema', () => {
  it('requires a student uuid', () => {
    expect(workoutDuplicateSchema.safeParse({ studentId: a }).success).toBe(true);
    expect(workoutDuplicateSchema.safeParse({ studentId: 'x' }).success).toBe(false);
  });
});
