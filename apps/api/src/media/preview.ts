import { execFile } from 'node:child_process';
import { access, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { MEDIA_SCOPE_RE, previewKey } from '@universo/shared';
import type { FastifyBaseLogger } from 'fastify';

const run = promisify(execFile);

const PREVIEW_SECONDS = 4;
const VIDEO_RE = /^[0-9a-f-]{36}\.(mp4|webm)$/;

/** ffmpeg arguments for a preview: first seconds, silent, shortest side 320px, small H.264. */
export function ffmpegArgs(input: string, output: string): string[] {
  return [
    ...['-nostdin', '-y', '-loglevel', 'error'],
    ...['-i', input],
    ...['-t', String(PREVIEW_SECONDS), '-an'],
    // Fill a 320px square tile (cropped by CSS), then round to the even sizes H.264 needs.
    ...[
      '-vf',
      'scale=320:320:force_original_aspect_ratio=increase,scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=24',
    ],
    ...['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p'],
    ...['-movflags', '+faststart', '-f', 'mp4', output],
  ];
}

/** Video file names in a scope folder listing that have no `-preview.mp4` next to them. */
export function missingPreviews(names: string[]): string[] {
  const present = new Set(names);
  return names.filter((name) => VIDEO_RE.test(name) && !present.has(previewKey(name)));
}

/**
 * Makes previews one at a time in the background, so an upload never waits on ffmpeg and the
 * homelab never runs several at once. A failure only leaves the poster showing in lists.
 */
export function createPreviewQueue(mediaDir: string, log: FastifyBaseLogger) {
  const abort = new AbortController();
  let tail = Promise.resolve();
  let disabled = false;

  async function make(videoKey: string) {
    const output = join(mediaDir, previewKey(videoKey));
    // Already made: the same video can be queued by an upload and the startup backfill.
    const exists = await access(output).then(
      () => true,
      () => false,
    );
    if (disabled || abort.signal.aborted || exists) {
      return;
    }
    // Not matched by MEDIA_FILE_RE, so a half-written preview is never served.
    const tmp = `${output}.tmp`;
    try {
      await run('ffmpeg', ffmpegArgs(join(mediaDir, videoKey), tmp), { signal: abort.signal });
      await rename(tmp, output);
    } catch (error) {
      await rm(tmp, { force: true });
      const { code, syscall } = error as NodeJS.ErrnoException;
      if (code === 'ENOENT' && syscall?.startsWith('spawn')) {
        disabled = true;
        log.warn('ffmpeg not found: video previews are disabled');
      } else if (!abort.signal.aborted) {
        // Only the key: ffmpeg's stderr is not worth logging and the key holds no personal data.
        log.warn({ videoKey }, 'video preview failed');
      }
    }
  }

  const enqueue = (videoKey: string) => {
    tail = tail.then(() => make(videoKey));
  };

  return {
    enqueue,
    /** Queues every stored video without a preview (videos from before, or a crash mid-job). */
    async backfill() {
      const scopes = await readdir(mediaDir).catch(() => []);
      for (const scope of scopes.filter((s) => MEDIA_SCOPE_RE.test(s))) {
        const names = await readdir(join(mediaDir, scope)).catch(() => []);
        for (const name of missingPreviews(names)) {
          enqueue(`${scope}/${name}`);
        }
      }
    },
    /** Kills a running ffmpeg and drops the rest; the next start's backfill picks them up. */
    close() {
      abort.abort();
      return tail;
    },
  };
}
