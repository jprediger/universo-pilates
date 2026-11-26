import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import type { Sql } from 'postgres';
import * as schema from './schema';

export function createDb(sql: Sql) {
  return drizzle({ client: sql, schema, casing: 'snake_case' });
}

export type Db = ReturnType<typeof createDb>;

// Resolves to apps/api/drizzle from both src/ (tsx) and dist/ (bundle).
const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));

export function runMigrations(db: Db) {
  return migrate(db, { migrationsFolder });
}
