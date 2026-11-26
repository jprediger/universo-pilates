import postgres from 'postgres';
import { buildApp } from './app';
import { createDb, runMigrations } from './db';
import { parseEnv } from './env';

const env = parseEnv(process.env);
const sql = postgres(env.DATABASE_URL, { connect_timeout: 5 });
await runMigrations(createDb(sql));
const app = buildApp(env, sql);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await sql.end({ timeout: 5 });
    process.exit(0);
  });
}

await app.listen({ port: env.PORT, host: env.HOST });
