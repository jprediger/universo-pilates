import { z } from 'zod';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
// iPhones record QuickTime (.mov): same ISO container as MP4, so it is stored and served as .mp4.
export const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'] as const;

const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** Media folder: the owning studio's id. */
export const MEDIA_SCOPE_RE = new RegExp(`^${uuid}$`);
/**
 * A file inside a scope folder: `<uuid>-thumb.webp`, `<uuid>-display.webp`, `<uuid>.mp4|webm`
 * and the video's `<uuid>-preview.mp4`.
 */
export const MEDIA_FILE_RE = new RegExp(
  `^${uuid}(-thumb\\.webp|-display\\.webp|\\.mp4|\\.webm|-preview\\.mp4)$`,
);

/** `<scope>/<uuid>`; the photo's files are `<key>-thumb.webp` and `<key>-display.webp`. */
export const photoKeySchema = z.string().regex(new RegExp(`^${uuid}/${uuid}$`));
/** `<scope>/<uuid>.<ext>`: the video file itself. */
export const videoKeySchema = z.string().regex(new RegExp(`^${uuid}/${uuid}\\.(mp4|webm)$`));

export type PhotoVariant = 'thumb' | 'display';

/** URL of a photo variant (or a video), relative to the site root. */
export const photoUrl = (key: string, variant: PhotoVariant) => `/api/media/${key}-${variant}.webp`;
export const videoUrl = (key: string) => `/api/media/${key}`;
/** The short, small looping clip the API makes from a video in the background (may not exist yet). */
export const previewKey = (videoKey: string) => videoKey.replace(/\.\w+$/, '-preview.mp4');
export const previewUrl = (videoKey: string) => `/api/media/${previewKey(videoKey)}`;

export const photoUploadResponseSchema = z.object({ photoKey: photoKeySchema });
export const videoUploadResponseSchema = z.object({
  videoKey: videoKeySchema,
  posterKey: photoKeySchema,
});
