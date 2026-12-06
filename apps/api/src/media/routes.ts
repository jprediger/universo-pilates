import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { access, mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import {
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  MEDIA_FILE_RE,
  MEDIA_SCOPE_RE,
  photoUploadResponseSchema,
  videoUploadResponseSchema,
} from '@universo/shared';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { fileTypeFromBuffer, fileTypeFromFile } from 'file-type';
import sharp from 'sharp';
import { z } from 'zod';
import { AppError, notFound } from '../errors';
import { createPreviewQueue } from './preview';
import { checkUpload } from './validate';

export interface MediaOptions {
  /** Absolute path of the media root (`/data/media` in Docker). */
  mediaDir: string;
}

const missingFile = () => new AppError(400, 'MISSING_FILE', 'Nenhum arquivo enviado.');

/** True when a stored media file exists; `path` is `<scope>/<file>`. */
export async function mediaExists(mediaDir: string, path: string): Promise<boolean> {
  return access(join(mediaDir, path)).then(
    () => true,
    () => false,
  );
}

/** Validates an image buffer and writes its `thumb` and `display` webp variants. Returns the key. */
async function storePhoto(input: Buffer, mediaDir: string, scope: string): Promise<string> {
  checkUpload('photo', (await fileTypeFromBuffer(input))?.mime, input.length);
  const id = randomUUID();
  const base = join(mediaDir, scope, id);
  // rotate() applies the EXIF orientation; metadata (GPS included) is dropped by default.
  const image = sharp(input).rotate();
  try {
    await Promise.all([
      image
        .clone()
        // Shortest side 320px, so the square grid tile can crop it without upscaling.
        .resize({ width: 320, height: 320, fit: 'outside', withoutEnlargement: true })
        .webp({ quality: 75 })
        .toFile(`${base}-thumb.webp`),
      image
        .clone()
        .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(`${base}-display.webp`),
    ]);
  } catch {
    await removeFiles([`${base}-thumb.webp`, `${base}-display.webp`]);
    throw new AppError(415, 'INVALID_IMAGE', 'Não foi possível ler a imagem.');
  }
  return `${scope}/${id}`;
}

/** Buffers a photo part, failing as soon as it passes the photo limit (the part limit is the video's). */
async function readPhotoPart(stream: AsyncIterable<Buffer>): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of stream) {
    bytes += chunk.length;
    if (bytes > MAX_PHOTO_BYTES) {
      checkUpload('photo', undefined, bytes); // throws 413
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const removeFiles = (paths: string[]) => Promise.all(paths.map((p) => rm(p, { force: true })));

/** Upload routes and GET /media; register inside the authenticated scope. */
export const mediaRoutes: FastifyPluginAsyncZod<MediaOptions> = async (app, { mediaDir }) => {
  // Multipart is accepted only by the routes of this plugin (CSRF rule: JSON elsewhere).
  await app.register(multipart, { limits: { fields: 0, files: 2, parts: 2 } });
  await app.register(fastifyStatic, {
    root: mediaDir,
    serve: false,
    cacheControl: false,
    // Only on a served file, so a 404 is never cached.
    setHeaders: (reply) => reply.header('Cache-Control', 'private, max-age=31536000, immutable'),
  });

  const previews = createPreviewQueue(mediaDir, app.log);
  app.addHook('onReady', () => {
    void previews.backfill();
  });
  app.addHook('onClose', () => previews.close());

  app.post(
    '/uploads/photo',
    { schema: { response: { 200: photoUploadResponseSchema } } },
    async (request) => {
      const part = await request.file({ limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } });
      if (part?.fieldname !== 'file') {
        throw missingFile();
      }
      const input = await part.toBuffer();
      await mkdir(join(mediaDir, request.studioId), { recursive: true });
      return { photoKey: await storePhoto(input, mediaDir, request.studioId) };
    },
  );

  app.post(
    '/uploads/video',
    { schema: { response: { 200: videoUploadResponseSchema } } },
    async (request) => {
      const scope = request.studioId;
      await mkdir(join(mediaDir, scope), { recursive: true });
      const written: string[] = [];
      let videoKey: string | undefined;
      let posterKey: string | undefined;
      try {
        for await (const part of request.parts({ limits: { fileSize: MAX_VIDEO_BYTES } })) {
          if (part.type !== 'file') {
            throw missingFile();
          }
          if (part.fieldname === 'file' && !videoKey) {
            const id = randomUUID();
            const tmp = join(mediaDir, scope, `${id}.upload`);
            written.push(tmp);
            // Streamed to disk, never buffered in memory.
            await pipeline(part.file, createWriteStream(tmp));
            const ext = checkUpload(
              'video',
              (await fileTypeFromFile(tmp))?.mime,
              part.file.bytesRead,
              part.file.truncated,
            );
            const file = `${id}.${ext}`;
            await rename(tmp, join(mediaDir, scope, file));
            written.push(join(mediaDir, scope, file));
            videoKey = `${scope}/${file}`;
          } else if (part.fieldname === 'poster' && !posterKey) {
            posterKey = await storePhoto(await readPhotoPart(part.file), mediaDir, scope);
            const base = join(mediaDir, posterKey);
            written.push(`${base}-thumb.webp`, `${base}-display.webp`);
          } else {
            throw new AppError(400, 'UNEXPECTED_FILE', 'Envie apenas o vídeo e a capa.');
          }
        }
        if (!videoKey || !posterKey) {
          throw missingFile();
        }
        previews.enqueue(videoKey);
        return { videoKey, posterKey };
      } catch (error) {
        await removeFiles(written);
        throw error;
      }
    },
  );

  app.get(
    '/media/:scope/:file',
    {
      schema: {
        params: z.object({
          scope: z.string().regex(MEDIA_SCOPE_RE),
          file: z.string().regex(MEDIA_FILE_RE),
        }),
      },
    },
    async (request, reply) => {
      const { scope, file } = request.params;
      // Only the owning studio; same 404 as a missing file.
      if (scope !== request.studioId) {
        throw notFound();
      }
      // The regexes above leave no room for `..` or separators; @fastify/send serves Range requests.
      return reply.sendFile(`${scope}/${file}`);
    },
  );
};
