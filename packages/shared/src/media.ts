import { z } from 'zod';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm'] as const;

const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** Media folder: a studio id, or `seed` for the global seed media. */
export const MEDIA_SCOPE_RE = new RegExp(`^(seed|${uuid})$`);
/** A file inside a scope folder: `<uuid>-thumb.webp`, `<uuid>-display.webp`, `<uuid>.mp4|webm`. */
export const MEDIA_FILE_RE = new RegExp(`^${uuid}(-thumb\\.webp|-display\\.webp|\\.mp4|\\.webm)$`);

/** `<scope>/<uuid>`; the photo's files are `<key>-thumb.webp` and `<key>-display.webp`. */
export const photoKeySchema = z.string().regex(new RegExp(`^(seed|${uuid})/${uuid}$`));
/** `<scope>/<uuid>.<ext>`: the video file itself. */
export const videoKeySchema = z.string().regex(new RegExp(`^(seed|${uuid})/${uuid}\\.(mp4|webm)$`));

export type PhotoVariant = 'thumb' | 'display';

/** URL of a photo variant (or a video), relative to the site root. */
export const photoUrl = (key: string, variant: PhotoVariant) => `/api/media/${key}-${variant}.webp`;
export const videoUrl = (key: string) => `/api/media/${key}`;

export const photoUploadResponseSchema = z.object({ photoKey: photoKeySchema });
export const videoUploadResponseSchema = z.object({
  videoKey: videoKeySchema,
  posterKey: photoKeySchema,
});
