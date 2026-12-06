import { resolve } from 'node:path';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { healthResponseSchema, type Me } from '@universo/shared';
import Fastify, { type FastifyError } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Sql } from 'postgres';
import { linkRoutes, loginRoute, requireAuth, sessionRoutes } from './auth/routes';
import { createDb } from './db';
import type { Env } from './env';
import { AppError, apiError, loggableError } from './errors';
import { exerciseRoutes } from './exercises/routes';
import { adminInstructorRoutes, instructorRoutes } from './instructors/routes';
import { mediaRoutes } from './media/routes';
import { studentRoutes } from './students/routes';
import { workoutRoutes } from './workouts/routes';

// Never log these: credentials and LGPD-sensitive student data.
export const redactPaths = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
  '*.password',
  '*.token',
  '*.healthNotes',
  '*.health_notes',
  // Student and workout notes.
  '*.notes',
  // Postgres errors can quote row values.
  'err.detail',
  'err.parameters',
];

export function buildApp(env: Env, sql: Sql) {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      redact: { paths: redactPaths, censor: '[redacted]' },
    },
    // Reachable only through nginx, which overwrites X-Forwarded-For with the real client IP.
    trustProxy: true,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send(apiError(error.code, error.message));
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply.status(400).send(apiError('VALIDATION', 'Dados inválidos.'));
    }
    // Fastify's own client errors (bad JSON, body too large…) keep their status.
    const status = typeof error.statusCode === 'number' ? error.statusCode : 500;
    if (status === 429) {
      return reply
        .status(429)
        .send(apiError('RATE_LIMITED', 'Muitas tentativas. Aguarde um minuto e tente de novo.'));
    }
    if (status === 413) {
      return reply.status(413).send(apiError('FILE_TOO_LARGE', 'Arquivo grande demais.'));
    }
    if (status < 500) {
      return reply
        .status(status)
        .send(apiError(error.code ?? 'BAD_REQUEST', 'Requisição inválida.'));
    }
    request.log.error(loggableError(error));
    return reply.status(500).send(apiError('INTERNAL', 'Erro interno. Tente novamente.'));
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send(apiError('NOT_FOUND', 'Não encontrado.')),
  );

  // CSRF: only JSON bodies are accepted (Fastify's default text/plain parser is what a
  // cross-site form could still send). Multipart is registered only on upload routes.
  app.removeContentTypeParser('text/plain');
  app.register(cookie);
  app.register(rateLimit, { global: false });
  app.decorateRequest('studioId', '');
  // Placeholder until requireAuth fills it; the type promises it only on authenticated routes.
  app.decorateRequest('instructor', null as unknown as Me);

  const auth = { db: createDb(sql), secureCookie: env.NODE_ENV !== 'development' };
  const mediaDir = resolve(env.MEDIA_DIR);

  app.register(
    async (api) => {
      api.get('/health', { schema: { response: { 200: healthResponseSchema } } }, async () => {
        await sql`select 1`;
        return { status: 'ok' as const };
      });

      api.register(loginRoute, auth);
      api.register(linkRoutes, auth);

      // Every route registered in this scope requires a session.
      api.register(async (authed) => {
        authed.addHook('onRequest', requireAuth(auth));
        authed.register(sessionRoutes, auth);
        authed.register(exerciseRoutes, { db: auth.db, mediaDir });
        authed.register(instructorRoutes, { db: auth.db });
        authed.register(adminInstructorRoutes, { db: auth.db });
        authed.register(mediaRoutes, { mediaDir });
        authed.register(studentRoutes, { db: auth.db });
        authed.register(workoutRoutes, { db: auth.db });
      });
    },
    { prefix: '/api' },
  );

  return app;
}
