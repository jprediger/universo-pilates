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

Before committing:

```bash
pnpm validate   # biome → typecheck → tests → build
```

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

## Backups

All state lives in two Docker volumes; back up both:

- `pgdata`: the database. Prefer a logical dump: `docker compose exec postgres pg_dump -U pilates pilates > backup.sql`.
- `media`: uploaded photos and videos (`/data/media` in the API container).
