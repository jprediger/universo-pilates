import { sql } from 'drizzle-orm';
import { index, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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

export const categories = pgTable('categories', {
  id: id(),
  slug: text().notNull().unique(),
  // pt-BR label shown in the UI.
  name: text().notNull(),
  createdAt: createdAt(),
});

export const exercises = pgTable(
  'exercises',
  {
    id: id(),
    // NULL marks the global, read-only seed.
    studioId: uuid().references(() => studios.id),
    name: text().notNull(),
    description: text().notNull().default(''),
    photoKey: text(),
    videoKey: text(),
    posterKey: text(),
    archivedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.studioId)],
);

export const exerciseCategories = pgTable(
  'exercise_categories',
  {
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    categoryId: uuid()
      .notNull()
      .references(() => categories.id),
  },
  (t) => [primaryKey({ columns: [t.exerciseId, t.categoryId] })],
);
