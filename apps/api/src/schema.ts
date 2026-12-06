import type { Apparatus } from '@universo/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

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
  // Empty while invited: the instructor fills it in when accepting the invite.
  name: text().notNull().default(''),
  // Always stored lowercase (normalized by the shared email schema).
  email: text().notNull().unique(),
  // Null while invited (pending): the account can't log in until the invite is accepted.
  passwordHash: text(),
  // Admins manage the studio's instructors.
  isAdmin: boolean().notNull().default(false),
  // sha256 of the one active invite / password link token (the token itself is never stored).
  linkTokenHash: text().unique(),
  linkExpiresAt: timestamp({ withTimezone: true }),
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
    studioId: uuid()
      .notNull()
      .references(() => studios.id),
    name: text().notNull(),
    description: text().notNull().default(''),
    // Validated by the shared apparatus schema.
    apparatus: text().$type<Apparatus>().notNull(),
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

export const students = pgTable(
  'students',
  {
    id: id(),
    studioId: uuid()
      .notNull()
      .references(() => studios.id),
    name: text().notNull(),
    // Digits only: DDD + number (normalized by the shared student schema).
    phone: text(),
    birthDate: date(),
    notes: text().notNull().default(''),
    // Sensitive (LGPD): never logged, never in list responses.
    healthNotes: text().notNull().default(''),
    responsibleInstructorId: uuid().references(() => instructors.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.studioId)],
);

export const workouts = pgTable(
  'workouts',
  {
    id: id(),
    studioId: uuid()
      .notNull()
      .references(() => studios.id),
    studentId: uuid()
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    createdBy: uuid().references(() => instructors.id, { onDelete: 'set null' }),
    // Who conducted the class (may differ from who built the workout).
    instructorId: uuid().references(() => instructors.id, { onDelete: 'set null' }),
    // The class date; the student's current workout is the one with the latest date.
    date: date().notNull(),
    notes: text().notNull().default(''),
    // Apparatus the class uses; empty means any.
    apparatus: text().array().$type<Apparatus[]>().notNull().default(sql`'{}'`),
    createdAt: createdAt(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.studentId, t.date, t.createdAt)],
);

export const workoutExercises = pgTable(
  'workout_exercises',
  {
    workoutId: uuid()
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    // restrict: exercises are archived, never deleted.
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
  },
  (t) => [primaryKey({ columns: [t.workoutId, t.position] }), index().on(t.exerciseId)],
);
