import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import postgres from 'postgres';
import { buildApp } from './app';
import { createDb, runMigrations } from './db';
import { parseEnv } from './env';
import { seedDatabase } from './seed';

const env = parseEnv(process.env);
const sql = postgres(env.DATABASE_URL, { connect_timeout: 5 });
const db = createDb(sql);
await runMigrations(db);
await seedDatabase(db);
await mkdir(resolve(env.MEDIA_DIR), { recursive: true });
const app = buildApp(env, sql);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await sql.end({ timeout: 5 });
    process.exit(0);
  });
}

await app.listen({ port: env.PORT, host: env.HOST });
