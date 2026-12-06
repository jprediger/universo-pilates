import { describe, expect, it } from 'vitest';
import {
  MEDIA_FILE_RE,
  MEDIA_SCOPE_RE,
  photoKeySchema,
  photoUrl,
  previewKey,
  previewUrl,
  videoKeySchema,
} from './media';

const studio = '0b6f6c1e-8a39-4f43-9f9e-4f7d0c3a1b2c';
const file = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';

describe('media keys', () => {
  it('accepts photo and video keys in a studio scope', () => {
    expect(photoKeySchema.safeParse(`${studio}/${file}`).success).toBe(true);
    expect(photoKeySchema.safeParse(`seed/${file}`).success).toBe(false);
    expect(videoKeySchema.safeParse(`${studio}/${file}.mp4`).success).toBe(true);
    expect(videoKeySchema.safeParse(`${studio}/${file}.webm`).success).toBe(true);
  });

  it.each([
    `../${file}`,
    `${studio}/../${file}`,
    `${studio}/${file}/x`,
    `/${studio}/${file}`,
    `${studio.toUpperCase()}/${file}`,
    `${studio}/${file}.mp4`,
    `other/${file}`,
    `${studio}/${file}\n`,
  ])('rejects photo key %j', (key) => {
    expect(photoKeySchema.safeParse(key).success).toBe(false);
  });

  it('rejects other video extensions', () => {
    expect(videoKeySchema.safeParse(`${studio}/${file}.mov`).success).toBe(false);
    expect(videoKeySchema.safeParse(`${studio}/${file}`).success).toBe(false);
  });

  it('matches only the stored file names', () => {
    expect(MEDIA_SCOPE_RE.test('seed')).toBe(false);
    expect(MEDIA_SCOPE_RE.test(studio)).toBe(true);
    expect(MEDIA_SCOPE_RE.test('..')).toBe(false);
    for (const name of [
      `${file}-thumb.webp`,
      `${file}-display.webp`,
      `${file}.mp4`,
      `${file}.webm`,
    ]) {
      expect(MEDIA_FILE_RE.test(name)).toBe(true);
    }
    for (const name of [`${file}.upload`, `${file}-thumb.webp/..`, '..', `${file}-other.webp`]) {
      expect(MEDIA_FILE_RE.test(name)).toBe(false);
    }
  });

  it('builds variant urls that the file regex accepts', () => {
    const url = photoUrl(`${studio}/${file}`, 'thumb');
    expect(url).toBe(`/api/media/${studio}/${file}-thumb.webp`);
    expect(MEDIA_FILE_RE.test(url.split('/').at(-1) ?? '')).toBe(true);
  });

  it('names the preview after its video, in a name the file regex accepts', () => {
    for (const ext of ['mp4', 'webm']) {
      expect(previewKey(`${studio}/${file}.${ext}`)).toBe(`${studio}/${file}-preview.mp4`);
    }
    const url = previewUrl(`${studio}/${file}.webm`);
    expect(url).toBe(`/api/media/${studio}/${file}-preview.mp4`);
    expect(MEDIA_FILE_RE.test(url.split('/').at(-1) ?? '')).toBe(true);
    expect(MEDIA_FILE_RE.test(`${file}-preview.webm`)).toBe(false);
  });
});
