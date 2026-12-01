import { MAX_PHOTO_BYTES, MAX_VIDEO_BYTES } from '@universo/shared';
import { describe, expect, it } from 'vitest';
import { checkUpload } from './validate';

describe('checkUpload', () => {
  it.each([
    ['photo', 'image/jpeg', 'jpeg'],
    ['photo', 'image/png', 'png'],
    ['photo', 'image/webp', 'webp'],
    ['video', 'video/mp4', 'mp4'],
    ['video', 'video/webm', 'webm'],
    ['video', 'video/quicktime', 'mp4'],
  ] as const)('accepts %s %s', (kind, mime, ext) => {
    expect(checkUpload(kind, mime, 1000)).toBe(ext);
  });

  it.each([
    ['photo', undefined],
    ['photo', 'image/gif'],
    ['photo', 'video/mp4'],
    ['video', 'image/png'],
  ] as const)('rejects %s detected as %s', (kind, mime) => {
    expect(() => checkUpload(kind, mime, 1000)).toThrow(
      expect.objectContaining({ statusCode: 415 }),
    );
  });

  it('rejects empty files', () => {
    expect(() => checkUpload('photo', 'image/png', 0)).toThrow(
      expect.objectContaining({ statusCode: 415 }),
    );
  });

  it('enforces the size limits, including truncated streams', () => {
    expect(checkUpload('photo', 'image/png', MAX_PHOTO_BYTES)).toBe('png');
    expect(() => checkUpload('photo', 'image/png', MAX_PHOTO_BYTES + 1)).toThrow(
      expect.objectContaining({ statusCode: 413, code: 'FILE_TOO_LARGE' }),
    );
    expect(() => checkUpload('video', 'video/mp4', MAX_VIDEO_BYTES + 1)).toThrow(
      expect.objectContaining({ statusCode: 413 }),
    );
    expect(() => checkUpload('video', 'video/mp4', 10, true)).toThrow(
      expect.objectContaining({ statusCode: 413 }),
    );
  });
});
