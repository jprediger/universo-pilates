import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  categoriesResponseSchema,
  type ExerciseData,
  exerciseListResponseSchema,
  exerciseSchema,
  photoUploadResponseSchema,
  videoUploadResponseSchema,
} from '@universo/shared';
import { z } from 'zod';
import { api, upload } from './api';

export const exercisesKey = ['exercises'] as const;

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => api('/categories', categoriesResponseSchema),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useExercises(q: string, category: string) {
  const params = new URLSearchParams();
  if (q) {
    params.set('q', q);
  }
  if (category) {
    params.set('category', category);
  }
  return useQuery({
    queryKey: [...exercisesKey, 'list', q, category],
    queryFn: () => api(`/exercises?${params}`, exerciseListResponseSchema),
    // Keeps the grid on screen while a new search loads.
    placeholderData: keepPreviousData,
  });
}

export function useExercise(id: string) {
  return useQuery({
    queryKey: [...exercisesKey, 'detail', id],
    queryFn: () => api(`/exercises/${id}`, exerciseSchema),
  });
}

export function saveExercise(id: string | undefined, input: ExerciseData) {
  return id
    ? api(`/exercises/${id}`, exerciseSchema, { method: 'PATCH', json: input })
    : api('/exercises', exerciseSchema, { method: 'POST', json: input });
}

export function archiveExercise(id: string) {
  return api(`/exercises/${id}/archive`, z.undefined(), { method: 'POST' });
}

export function uploadPhoto(photo: Blob, onProgress: (fraction: number) => void) {
  const form = new FormData();
  form.append('file', photo, 'photo');
  return upload('/uploads/photo', form, photoUploadResponseSchema, onProgress);
}

export function uploadVideo(video: Blob, poster: Blob, onProgress: (fraction: number) => void) {
  const form = new FormData();
  // Poster first: it is small, so a bad poster fails before the video is streamed.
  form.append('poster', poster, 'poster');
  form.append('file', video, 'video');
  return upload('/uploads/video', form, videoUploadResponseSchema, onProgress);
}
