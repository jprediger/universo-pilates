import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { seedExerciseId, seedExercises } from './seed';

describe('seed', () => {
  it('has 20–30 uniquely named exercises, each with a description and a category', () => {
    expect(seedExercises.length).toBeGreaterThanOrEqual(20);
    expect(seedExercises.length).toBeLessThanOrEqual(30);
    expect(new Set(seedExercises.map((e) => e.name)).size).toBe(seedExercises.length);
    for (const e of seedExercises) {
      expect(e.description.length).toBeGreaterThan(50);
      expect(e.categories.length).toBeGreaterThan(0);
    }
  });

  it('derives stable, valid UUIDs from the name', () => {
    const id = seedExerciseId('Roll Up');
    expect(seedExerciseId('Roll Up')).toBe(id);
    expect(seedExerciseId('Saw')).not.toBe(id);
    expect(z.uuid().safeParse(id).success).toBe(true);
  });
});
