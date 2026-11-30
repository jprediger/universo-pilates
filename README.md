# Universo Pilates

Mobile-first web app for Pilates instructors. Product rules live in [CLAUDE.md](CLAUDE.md); the build plan in [docs/implementation-plan.md](docs/implementation-plan.md).

```
apps/api         Fastify API (Node 24)
apps/web         Vite + React SPA
packages/shared  Zod schemas shared by api and web
```

## Development

Requirements: Node 24 (`nvm use`), pnpm and Docker (for the dev database).

```bash
cp .env.example .env
pnpm install
```

Start the dev database ([docker-compose.dev.yml](docker-compose.dev.yml): Postgres on `127.0.0.1:5432`, credentials from `.env`, data in its own `pgdata-dev` volume):

```bash
docker compose -f docker-compose.dev.yml up -d
```

To wipe it: `docker compose -f docker-compose.dev.yml down -v`.

Then, in two terminals:

```bash
pnpm --filter api dev   # http://localhost:3000/api/health
pnpm --filter web dev   # http://localhost:5173, proxies /api to the API
```

The API applies pending migrations and upserts the categories on start. `create-studio` copies the starter exercises (`apps/api/src/seed.ts`) into the new studio. After changing `apps/api/src/schema.ts`, generate a migration with `pnpm --filter api db:generate` and commit it.

Before committing:

```bash
pnpm validate   # biome → typecheck → tests → build → drizzle-kit check
```

## Studios and instructors

There is no admin panel; use the CLI (passwords are prompted, never passed as arguments):

```bash
pnpm --filter api cli create-studio "Studio Name"
pnpm --filter api cli list-studios
pnpm --filter api cli create-instructor --studio <studio-id> --name "Ana" --email ana@example.com
pnpm --filter api cli reset-password ana@example.com   # also ends that instructor's sessions
```

In Docker: `docker compose exec api node dist/cli.mjs <command> …`.

## Docker

```bash
cp .env.example .env    # set a real POSTGRES_PASSWORD
docker compose up -d --build
```

The app is served on `http://localhost:${WEB_PORT}` (default 8080); nginx serves the SPA and proxies `/api` to the API. Postgres and the API are not published on the host.

To expose it through Cloudflare, put the tunnel token in `TUNNEL_TOKEN` and start with the `tunnel` profile:

```bash
docker compose --profile tunnel up -d
```

Point the tunnel's public hostname at `http://web:80`. Cloudflare terminates HTTPS.

The session cookie is `Secure` outside development, so log in over HTTPS (the tunnel) or on `http://localhost`; plain `http://<lan-ip>:8080` won't keep the session. nginx trusts Cloudflare's `CF-Connecting-IP` only from the Docker network (where `cloudflared` runs), and the API uses that IP for the login rate limit.

## Backups

All state lives in two Docker volumes; back up both:

- `pgdata`: the database. Prefer a logical dump: `docker compose exec postgres pg_dump -U pilates pilates > backup.sql`.
- `media`: uploaded photos and videos (`/data/media` in the API container).
