import { describe, expect, it } from 'vitest';
import { exerciseIdsError } from './exercise-ids';

const found = [
  { id: 'a', archived: false },
  { id: 'b', archived: true },
];

describe('exerciseIdsError', () => {
  it('accepts active exercises of the studio, repeated or not', () => {
    expect(exerciseIdsError(['a', 'a'], found, new Set())).toBeNull();
  });

  it('rejects ids the studio does not have (other studio or unknown)', () => {
    expect(exerciseIdsError(['a', 'x'], found, new Set())).toBe('Exercício inválido.');
  });

  it('rejects archived exercises that were not already in the workout', () => {
    expect(exerciseIdsError(['b'], found, new Set())).toMatch(/arquivado/);
  });

  it('keeps archived exercises the workout already had', () => {
    expect(exerciseIdsError(['a', 'b'], found, new Set(['b']))).toBeNull();
  });
});
