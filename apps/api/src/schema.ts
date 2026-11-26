import { sql } from 'drizzle-orm';
import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const id = () => uuid().primaryKey().default(sql`gen_random_uuid()`);
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const studios = pgTable('studios', {
  id: id(),
  name: text().notNull(),
  createdAt: createdAt(),
});

export const instructors = pgTable('instructors', {
  id: id(),
  studioId: uuid()
    .notNull()
    .references(() => studios.id),
  name: text().notNull(),
  // Always stored lowercase (normalized by the shared email schema).
  email: text().notNull().unique(),
  passwordHash: text().notNull(),
  createdAt: createdAt(),
});

export const sessions = pgTable('sessions', {
  // sha256 of the cookie token; the token itself is never stored.
  id: text().primaryKey(),
  instructorId: uuid()
    .notNull()
    .references(() => instructors.id, { onDelete: 'cascade' }),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAt(),
});
