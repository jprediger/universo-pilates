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

/**
 * Formats typed or pasted input as "(DD) NNNNN-NNNN", progressively. Keeps only what the shared
 * phone schema accepts: digits, a leading 55 country code dropped, at most DDD + 9 digits.
 */
export function maskPhone(input: string) {
  let digits = input.replace(/\D/g, '');
  if (digits.length > 11 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);
  if (digits.length <= 2) {
    return digits && `(${digits}`;
  }
  const ddd = `(${digits.slice(0, 2)}) `;
  const number = digits.slice(2);
  if (number.length <= 4) {
    return ddd + number;
  }
  const split = number.length === 9 ? 5 : 4;
  return `${ddd}${number.slice(0, split)}-${number.slice(split)}`;
}

/** Phones are stored as DDD + number digits (see the shared student schema). */
export const formatPhone = maskPhone;

export const telLink = (phone: string) => `tel:+55${phone}`;
export const whatsappLink = (phone: string) => `https://wa.me/55${phone}`;
