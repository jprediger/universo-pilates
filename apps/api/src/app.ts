import type { ApiError } from '@universo/shared';
import { healthResponseSchema } from '@universo/shared';
import Fastify, { type FastifyError } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Sql } from 'postgres';
import type { Env } from './env';

// Never log these: credentials and LGPD-sensitive health data.
const redactPaths = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
  '*.password',
  '*.healthNotes',
  '*.health_notes',
];

function apiError(code: string, message: string): ApiError {
  return { error: { code, message } };
}

export function buildApp(env: Env, sql: Sql) {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      redact: { paths: redactPaths, censor: '[redacted]' },
    },
    // The API is reachable only through nginx on the compose network.
    trustProxy: true,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply.status(400).send(apiError('VALIDATION', 'Dados inválidos.'));
    }
    // Fastify's own client errors (bad JSON, body too large…) keep their status.
    const status = typeof error.statusCode === 'number' ? error.statusCode : 500;
    if (status < 500) {
      return reply
        .status(status)
        .send(apiError(error.code ?? 'BAD_REQUEST', 'Requisição inválida.'));
    }
    request.log.error(error);
    return reply.status(500).send(apiError('INTERNAL', 'Erro interno. Tente novamente.'));
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send(apiError('NOT_FOUND', 'Não encontrado.')),
  );

  app.register(
    async (api) => {
      api.get('/health', { schema: { response: { 200: healthResponseSchema } } }, async () => {
        await sql`select 1`;
        return { status: 'ok' as const };
      });
    },
    { prefix: '/api' },
  );

  return app;
}
