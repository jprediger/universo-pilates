import { z } from 'zod';

/** `date` as `YYYY-MM-DD` in the local time zone (ISO dates compare as strings). */
export const localIsoDate = (date = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * Brazilian phone, stored as digits: DDD + number (10 digits landline, 11 mobile).
 * Formatting and a leading +55 are dropped; empty becomes null.
 */
const phoneSchema = z
  .string()
  .max(30, 'Telefone inválido. Use DDD + número.')
  .nullable()
  .transform((value, ctx) => {
    let digits = (value ?? '').replace(/\D/g, '');
    if (digits === '') {
      return null;
    }
    if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
      digits = digits.slice(2);
    }
    if (digits.length !== 10 && digits.length !== 11) {
      ctx.addIssue({ code: 'custom', message: 'Telefone inválido. Use DDD + número.' });
      return z.NEVER;
    }
    return digits;
  });

/** `YYYY-MM-DD`, not in the future; empty becomes null. */
const birthDateSchema = z.union([
  z.literal('').transform(() => null),
  z.null(),
  z.iso
    .date('Data inválida.')
    .refine((d) => d >= '1900-01-01', 'Data inválida.')
    .refine((d) => d <= localIsoDate(), 'A data não pode ser no futuro.'),
]);

const longText = z.string().trim().max(4000, 'Texto longo demais.');

/** Body of POST /students and PATCH /students/:id (PATCH replaces every field). */
export const studentInputSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome.').max(120, 'Nome longo demais.'),
  phone: phoneSchema,
  birthDate: birthDateSchema,
  notes: longText,
  // Sensitive (LGPD): never logged, never in list responses.
  healthNotes: longText,
  // An instructor of the studio; empty (form "Nenhum") becomes null.
  responsibleInstructorId: z.union([z.literal('').transform(() => null), z.null(), z.uuid()]),
});
export type StudentInput = z.input<typeof studentInputSchema>;
export type StudentData = z.output<typeof studentInputSchema>;

export const studentListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
});

/** List item: deliberately without notes and health notes. */
export const studentSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  phone: z.string().nullable(),
});
export type StudentSummary = z.infer<typeof studentSummarySchema>;
export const studentListResponseSchema = z.array(studentSummarySchema);

export const studentSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  phone: z.string().nullable(),
  birthDate: z.string().nullable(),
  notes: z.string(),
  healthNotes: z.string(),
  responsibleInstructorId: z.uuid().nullable(),
});
export type Student = z.infer<typeof studentSchema>;

export const instructorSchema = z.object({ id: z.uuid(), name: z.string() });
export type Instructor = z.infer<typeof instructorSchema>;
/** GET /instructors: the studio's instructors, by name. */
export const instructorListResponseSchema = z.array(instructorSchema);
