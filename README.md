# Universo Pilates

Mobile-first web app for Pilates instructors. Product rules live in [CLAUDE.md](CLAUDE.md); the build plan in [docs/implementation-plan.md](docs/implementation-plan.md).

```
apps/api         Fastify API (Node 24)
apps/web         Vite + React SPA
packages/shared  Zod schemas shared by api and web
```

## Development

Requirements: Node 24 (`nvm use`), pnpm, and a PostgreSQL 17 database.

```bash
cp .env.example .env
pnpm install
```

Start a throwaway database (matches the values in `.env.example`):

```bash
docker run -d --name pilates-db -p 5432:5432 -e POSTGRES_USER=pilates -e POSTGRES_PASSWORD=change-me -e POSTGRES_DB=pilates postgres:17-alpine
```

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
