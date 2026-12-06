import { describe, expect, it } from 'vitest';
import { ffmpegArgs, missingPreviews } from './preview';

const a = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const b = '0b6f6c1e-8a39-4f43-9f9e-4f7d0c3a1b2c';

describe('missingPreviews', () => {
  it('lists the videos that have no preview yet', () => {
    const names = [
      `${a}.mp4`,
      `${a}-preview.mp4`,
      `${b}.webm`,
      `${b}-thumb.webp`,
      `${b}-display.webp`,
      'c.upload',
      `${b}.preview.tmp`,
    ];
    expect(missingPreviews(names)).toEqual([`${b}.webm`]);
  });

  it('never treats a preview as a video', () => {
    expect(missingPreviews([`${a}-preview.mp4`])).toEqual([]);
  });
});

describe('ffmpegArgs', () => {
  it('cuts a short silent mp4 that browsers can stream', () => {
    const args = ffmpegArgs('/m/in.mp4', '/m/out.tmp');
    expect(args.slice(args.indexOf('-i'), args.indexOf('-i') + 2)).toEqual(['-i', '/m/in.mp4']);
    expect(args.at(-1)).toBe('/m/out.tmp');
    expect(args).toContain('-an');
    expect(args.join(' ')).toContain('-f mp4');
    expect(args.join(' ')).toContain('-movflags +faststart');
    expect(args.join(' ')).toContain('-pix_fmt yuv420p');
  });
});
