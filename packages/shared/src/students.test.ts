import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localIsoDate, studentInputSchema, studentSummarySchema } from './students';

const valid = {
  name: '  Ana Souza ',
  phone: '(51) 99876-5432',
  birthDate: '1990-05-20',
  notes: 'Prefere aulas pela manhã.',
  healthNotes: 'Hérnia de disco L4-L5.',
  responsibleInstructorId: '3f9c2d1e-4b5a-4c6d-8e7f-a0b1c2d3e4f5',
};

describe('studentInputSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 30, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('turns an empty responsible instructor into null and rejects other ids', () => {
    expect(
      studentInputSchema.parse({ ...valid, responsibleInstructorId: '' }).responsibleInstructorId,
    ).toBeNull();
    expect(studentInputSchema.safeParse({ ...valid, responsibleInstructorId: 'x' }).success).toBe(
      false,
    );
  });

  it('trims the name and keeps only the phone digits', () => {
    const student = studentInputSchema.parse(valid);
    expect(student.name).toBe('Ana Souza');
    expect(student.phone).toBe('51998765432');
  });

  it('requires a name, with a pt-BR message', () => {
    const result = studentInputSchema.safeParse({ ...valid, name: '   ' });
    expect(result.error?.issues[0]?.message).toBe('Informe o nome.');
  });

  it.each([
    ['+55 51 99876-5432', '51998765432'],
    ['55 (51) 3333-4444', '5133334444'],
    ['51 3333-4444', '5133334444'],
  ])('normalizes %s to %s', (phone, digits) => {
    expect(studentInputSchema.parse({ ...valid, phone }).phone).toBe(digits);
  });

  it('turns an empty phone into null', () => {
    expect(studentInputSchema.parse({ ...valid, phone: '  ' }).phone).toBeNull();
  });

  it.each(['9876-5432', '123', '519987654321234'])('rejects the phone %s', (phone) => {
    const result = studentInputSchema.safeParse({ ...valid, phone });
    expect(result.error?.issues[0]?.message).toBe('Telefone inválido. Use DDD + número.');
  });

  it('accepts a birth date of today and turns an empty one into null', () => {
    expect(studentInputSchema.parse({ ...valid, birthDate: '2026-11-30' }).birthDate).toBe(
      '2026-11-30',
    );
    expect(studentInputSchema.parse({ ...valid, birthDate: '' }).birthDate).toBeNull();
  });

  it('rejects a birth date in the future', () => {
    const result = studentInputSchema.safeParse({ ...valid, birthDate: '2026-12-01' });
    expect(result.error?.issues[0]?.message).toBe('A data não pode ser no futuro.');
  });

  it('rejects malformed birth dates', () => {
    expect(studentInputSchema.safeParse({ ...valid, birthDate: '20/05/1990' }).success).toBe(false);
    expect(studentInputSchema.safeParse({ ...valid, birthDate: '1990-02-30' }).success).toBe(false);
  });
});

describe('studentSummarySchema', () => {
  it('drops health notes from list items', () => {
    const item = studentSummarySchema.parse({
      id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
      name: 'Ana',
      phone: null,
      healthNotes: 'sensível',
      notes: 'x',
    });
    expect(item).not.toHaveProperty('healthNotes');
    expect(item).not.toHaveProperty('notes');
  });
});

describe('localIsoDate', () => {
  it('uses the local calendar date, zero-padded', () => {
    expect(localIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localIsoDate(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });
});
