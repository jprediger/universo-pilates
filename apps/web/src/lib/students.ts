import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type StudentData, studentListResponseSchema, studentSchema } from '@universo/shared';
import { z } from 'zod';
import { api } from './api';

export const studentsKey = ['students'] as const;

export function useStudents(q: string) {
  const params = new URLSearchParams(q ? { q } : {});
  return useQuery({
    queryKey: [...studentsKey, 'list', q],
    queryFn: () => api(`/students?${params}`, studentListResponseSchema),
    placeholderData: keepPreviousData,
  });
}

export function useStudent(id: string) {
  return useQuery({
    queryKey: [...studentsKey, 'detail', id],
    queryFn: () => api(`/students/${id}`, studentSchema),
  });
}

export function saveStudent(id: string | undefined, input: StudentData) {
  return id
    ? api(`/students/${id}`, studentSchema, { method: 'PATCH', json: input })
    : api('/students', studentSchema, { method: 'POST', json: input });
}

export function deleteStudent(id: string) {
  return api(`/students/${id}`, z.undefined(), { method: 'DELETE' });
}

/** Full years between `birthDate` (`YYYY-MM-DD`) and `today`. */
export function ageOn(birthDate: string, today: Date) {
  const [year = 0, month = 0, day = 0] = birthDate.split('-').map(Number);
  const beforeBirthday =
    today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  return today.getFullYear() - year - (beforeBirthday ? 1 : 0);
}

export const formatBirthDate = (birthDate: string) => birthDate.split('-').reverse().join('/');

/** Phones are stored as DDD + number digits (see the shared student schema). */
export const formatPhone = (phone: string) =>
  phone.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');

export const telLink = (phone: string) => `tel:+55${phone}`;
export const whatsappLink = (phone: string) => `https://wa.me/55${phone}`;
