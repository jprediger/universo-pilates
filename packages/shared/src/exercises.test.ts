import { describe, expect, it } from 'vitest';
import { exerciseInputSchema, exerciseListQuerySchema } from './exercises';

const studio = '0b6f6c1e-8a39-4f43-9f9e-4f7d0c3a1b2c';
const file = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const valid = {
  name: '  Roll Up ',
  description: 'Descrição',
  apparatus: 'reformer',
  categoryIds: [file],
  photoKey: `${studio}/${file}`,
  videoKey: `${studio}/${file}.mp4`,
  posterKey: `${studio}/${file}`,
};

describe('exerciseInputSchema', () => {
  it('accepts a full exercise and trims the name', () => {
    expect(exerciseInputSchema.parse(valid).name).toBe('Roll Up');
  });

  it('accepts an exercise without media or categories', () => {
    const input = { ...valid, categoryIds: [], photoKey: null, videoKey: null, posterKey: null };
    expect(exerciseInputSchema.safeParse(input).success).toBe(true);
  });

  it('requires a name, with a pt-BR message', () => {
    const result = exerciseInputSchema.safeParse({ ...valid, name: '   ' });
    expect(result.error?.issues[0]?.message).toBe('Informe o nome.');
  });

  it('requires the video and its poster together', () => {
    expect(exerciseInputSchema.safeParse({ ...valid, posterKey: null }).success).toBe(false);
    expect(exerciseInputSchema.safeParse({ ...valid, videoKey: null }).success).toBe(false);
  });

  it('requires a known apparatus', () => {
    const result = exerciseInputSchema.safeParse({ ...valid, apparatus: '' });
    expect(result.error?.issues[0]?.message).toBe('Escolha o aparelho.');
  });

  it('rejects malformed media keys and category ids', () => {
    expect(exerciseInputSchema.safeParse({ ...valid, photoKey: '../etc/passwd' }).success).toBe(
      false,
    );
    expect(exerciseInputSchema.safeParse({ ...valid, categoryIds: ['x'] }).success).toBe(false);
  });
});

describe('exerciseListQuerySchema', () => {
  it('splits the apparatus list and rejects unknown ones', () => {
    expect(exerciseListQuerySchema.parse({ apparatus: 'reformer,chair' }).apparatus).toEqual([
      'reformer',
      'chair',
    ]);
    expect(exerciseListQuerySchema.parse({}).apparatus).toEqual([]);
    expect(exerciseListQuerySchema.safeParse({ apparatus: 'reformer,x' }).success).toBe(false);
  });
});
