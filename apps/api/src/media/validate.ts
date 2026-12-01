import {
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  PHOTO_MIME_TYPES,
  VIDEO_MIME_TYPES,
} from '@universo/shared';
import { AppError } from '../errors';

export type UploadKind = 'photo' | 'video';

const rules = {
  photo: {
    mimes: PHOTO_MIME_TYPES as readonly string[],
    maxBytes: MAX_PHOTO_BYTES,
    badType: 'Envie uma foto JPEG, PNG ou WebP.',
    tooLarge: 'A foto deve ter no máximo 5 MB.',
  },
  video: {
    mimes: VIDEO_MIME_TYPES as readonly string[],
    maxBytes: MAX_VIDEO_BYTES,
    badType: 'Envie um vídeo MP4, MOV ou WebM.',
    tooLarge: 'O vídeo deve ter no máximo 50 MB.',
  },
} as const;

/**
 * Checks an upload by the type detected from its content (magic bytes, never the file name)
 * and its size. Returns the file extension to store it with, or throws a pt-BR AppError.
 */
export function checkUpload(
  kind: UploadKind,
  detectedMime: string | undefined,
  bytes: number,
  truncated = false,
): string {
  const rule = rules[kind];
  if (truncated || bytes > rule.maxBytes) {
    throw new AppError(413, 'FILE_TOO_LARGE', rule.tooLarge);
  }
  if (bytes === 0 || !detectedMime || !rule.mimes.includes(detectedMime)) {
    throw new AppError(415, 'UNSUPPORTED_FILE', rule.badType);
  }
  if (detectedMime === 'video/quicktime') {
    return 'mp4';
  }
  // 'video/mp4' → 'mp4', 'image/webp' → 'webp'
  return detectedMime.slice(detectedMime.indexOf('/') + 1);
}
