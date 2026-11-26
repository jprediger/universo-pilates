import type { CookieSerializeOptions } from '@fastify/cookie';
import { apiErrorSchema, loginInputSchema, type Me, meResponseSchema } from '@universo/shared';
import { eq, lt } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { Db } from '../db';
import { apiError } from '../errors';
import { instructors, sessions, studios } from '../schema';
import { verifyPassword } from './password';
import {
  generateToken,
  hashToken,
  isExpired,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  sessionExpiry,
  shouldRenew,
} from './session';

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by requireAuth. The only studio id routes may use for tenant filtering. */
    studioId: string;
    /** Set by requireAuth; read it only on authenticated routes. */
    instructor: Me;
  }
}

export interface AuthOptions {
  db: Db;
  /** False only in development, where the API is served over plain http. */
  secureCookie: boolean;
}

function cookieOptions(secure: boolean): CookieSerializeOptions {
  return { httpOnly: true, secure, sameSite: 'lax', path: '/api', maxAge: SESSION_TTL_MS / 1000 };
}

// Same attributes as when set, so browsers replace the cookie instead of ignoring the clear.
function clearOptions(secure: boolean): CookieSerializeOptions {
  const { maxAge: _, ...options } = cookieOptions(secure);
  return options;
}

const unauthenticated = apiError('UNAUTHENTICATED', 'Sessão expirada. Entre novamente.');

const loginRateLimit = {
  max: 5,
  timeWindow: 60_000,
  // After validation, so the key can use the normalized email.
  hook: 'preHandler' as const,
  keyGenerator: (request: FastifyRequest) => {
    const body = request.body as { email?: string } | undefined;
    return `${request.ip}|${body?.email ?? ''}`;
  },
};

/** onRequest hook: loads the session's instructor + studio onto the request, or replies 401. */
export function requireAuth({ db, secureCookie }: AuthOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (!token) {
      return reply.code(401).send(unauthenticated);
    }
    const id = hashToken(token);
    const [row] = await db
      .select({
        expiresAt: sessions.expiresAt,
        id: instructors.id,
        name: instructors.name,
        email: instructors.email,
        studioId: studios.id,
        studioName: studios.name,
      })
      .from(sessions)
      .innerJoin(instructors, eq(sessions.instructorId, instructors.id))
      .innerJoin(studios, eq(instructors.studioId, studios.id))
      .where(eq(sessions.id, id));

    const now = new Date();
    if (!row || isExpired(row.expiresAt, now)) {
      if (row) {
        await db.delete(sessions).where(eq(sessions.id, id));
      }
      reply.clearCookie(SESSION_COOKIE, clearOptions(secureCookie));
      return reply.code(401).send(unauthenticated);
    }
    if (shouldRenew(row.expiresAt, now)) {
      await db
        .update(sessions)
        .set({ expiresAt: sessionExpiry(now) })
        .where(eq(sessions.id, id));
      reply.setCookie(SESSION_COOKIE, token, cookieOptions(secureCookie));
    }
    const { expiresAt: _, studioId, ...instructor } = row;
    request.studioId = studioId;
    request.instructor = instructor;
  };
}

/** POST /auth/login (public). */
export const loginRoute: FastifyPluginAsyncZod<AuthOptions> = async (app, { db, secureCookie }) => {
  app.post(
    '/auth/login',
    {
      schema: {
        body: loginInputSchema,
        response: { 200: meResponseSchema, 401: apiErrorSchema },
      },
      config: { rateLimit: loginRateLimit },
    },
    async (request, reply) => {
      const { email, password } = request.body;
      const [found] = await db
        .select({
          id: instructors.id,
          name: instructors.name,
          email: instructors.email,
          passwordHash: instructors.passwordHash,
          studioName: studios.name,
        })
        .from(instructors)
        .innerJoin(studios, eq(instructors.studioId, studios.id))
        .where(eq(instructors.email, email));

      if (!(await verifyPassword(found?.passwordHash, password)) || !found) {
        return reply.code(401).send(apiError('INVALID_CREDENTIALS', 'E-mail ou senha incorretos.'));
      }

      const now = new Date();
      const token = generateToken();
      await db.delete(sessions).where(lt(sessions.expiresAt, now));
      await db
        .insert(sessions)
        .values({ id: hashToken(token), instructorId: found.id, expiresAt: sessionExpiry(now) });
      reply.setCookie(SESSION_COOKIE, token, cookieOptions(secureCookie));
      const { passwordHash: _, ...me } = found;
      return me;
    },
  );
};

/** GET /auth/me and POST /auth/logout; register inside a scope guarded by requireAuth. */
export const sessionRoutes: FastifyPluginAsyncZod<AuthOptions> = async (
  app,
  { db, secureCookie },
) => {
  app.get('/auth/me', { schema: { response: { 200: meResponseSchema } } }, async (request) => {
    return request.instructor;
  });

  app.post('/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) {
      await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
    }
    reply.clearCookie(SESSION_COOKIE, clearOptions(secureCookie));
    return reply.code(204).send();
  });
};
