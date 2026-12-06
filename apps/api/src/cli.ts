import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { emailSchema, newPasswordSchema } from '@universo/shared';
import { asc, eq } from 'drizzle-orm';
import postgres from 'postgres';
import { z } from 'zod';
import { hashPassword } from './auth/password';
import { createDb, type Db, runMigrations } from './db';
import { parseEnv } from './env';
import { instructors, sessions, studios } from './schema';
import { seedExercises, seedStudioExercises } from './seed';

const usage = `Usage:
  cli create-studio <name>
  cli create-instructor --studio <id> --name <name> --email <email> [--admin]
  cli make-admin <email>
  cli reset-password <email>
  cli list-studios`;

class CliError extends Error {}

const print = (text: string) => stdout.write(`${text}\n`);

// One reader for all prompts, so piped lines are not lost between them.
let pipedLines: AsyncIterator<string> | undefined;

/** Reads one line from stdin without echoing it when stdin is a terminal. */
async function promptHidden(label: string): Promise<string> {
  stdout.write(label);
  if (!stdin.isTTY) {
    pipedLines ??= createInterface({ input: stdin })[Symbol.asyncIterator]();
    const line = await pipedLines.next();
    return line.done ? '' : line.value;
  }
  stdin.setRawMode(true);
  stdin.setEncoding('utf8');
  stdin.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    const done = (finish: () => void) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off('data', onData);
      stdout.write('\n');
      finish();
    };
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          return done(() => resolve(value));
        }
        if (char === '\u0003') {
          return done(() => reject(new CliError('Cancelled.')));
        }
        value = char === '\u007f' || char === '\b' ? value.slice(0, -1) : value + char;
      }
    };
    stdin.on('data', onData);
  });
}

async function promptNewPassword(): Promise<string> {
  const password = await promptHidden('Password: ');
  const parsed = newPasswordSchema.safeParse(password);
  if (!parsed.success) {
    throw new CliError(parsed.error.issues[0]?.message ?? 'Invalid password.');
  }
  if ((await promptHidden('Confirm password: ')) !== password) {
    throw new CliError('Passwords do not match.');
  }
  return password;
}

function parse<T>(schema: z.ZodType<T>, value: unknown, what: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new CliError(`Invalid ${what}.\n${usage}`);
  }
  return result.data;
}

const nameSchema = z.string().trim().min(1);

async function run(db: Db, command: string | undefined, args: string[]) {
  switch (command) {
    case 'create-studio': {
      const name = parse(nameSchema, args.join(' '), 'studio name');
      const studio = await db.transaction(async (tx) => {
        const [row] = await tx.insert(studios).values({ name }).returning();
        if (!row) {
          throw new CliError('Studio insert returned no row');
        }
        await seedStudioExercises(tx, row.id);
        return row;
      });
      print(`Created studio ${studio.id} (${name}) with ${seedExercises.length} starter exercises`);
      return;
    }
    case 'create-instructor': {
      const { values } = parseArgs({
        args,
        options: {
          studio: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string' },
          admin: { type: 'boolean', default: false },
        },
      });
      const studioId = parse(z.uuid(), values.studio, '--studio id');
      const name = parse(nameSchema, values.name, '--name');
      const email = parse(emailSchema, values.email, '--email');
      const [studio] = await db.select().from(studios).where(eq(studios.id, studioId));
      if (!studio) {
        throw new CliError(`No studio with id ${studioId}.`);
      }
      const [taken] = await db.select().from(instructors).where(eq(instructors.email, email));
      if (taken) {
        throw new CliError(`An instructor with email ${email} already exists.`);
      }
      const passwordHash = await hashPassword(await promptNewPassword());
      const [created] = await db
        .insert(instructors)
        .values({ studioId, name, email, passwordHash, isAdmin: values.admin })
        .returning({ id: instructors.id });
      print(`Created instructor ${created?.id} (${email}) in ${studio.name}`);
      return;
    }
    case 'make-admin': {
      const email = parse(emailSchema, args[0], 'email');
      const [updated] = await db
        .update(instructors)
        .set({ isAdmin: true })
        .where(eq(instructors.email, email))
        .returning({ id: instructors.id });
      if (!updated) {
        throw new CliError(`No instructor with email ${email}.`);
      }
      print(`${email} is now an admin.`);
      return;
    }
    case 'reset-password': {
      const email = parse(emailSchema, args[0], 'email');
      const [found] = await db.select().from(instructors).where(eq(instructors.email, email));
      if (!found) {
        throw new CliError(`No instructor with email ${email}.`);
      }
      const passwordHash = await hashPassword(await promptNewPassword());
      await db.transaction(async (tx) => {
        await tx.update(instructors).set({ passwordHash }).where(eq(instructors.id, found.id));
        // Log out every device that used the old password.
        await tx.delete(sessions).where(eq(sessions.instructorId, found.id));
      });
      print(`Password reset for ${email}; existing sessions ended.`);
      return;
    }
    case 'list-studios': {
      const rows = await db.select().from(studios).orderBy(asc(studios.createdAt));
      print(rows.length ? rows.map((s) => `${s.id}  ${s.name}`).join('\n') : 'No studios yet.');
      return;
    }
    default:
      throw new CliError(usage);
  }
}

const env = parseEnv(process.env);
const sql = postgres(env.DATABASE_URL, { connect_timeout: 5, onnotice: () => {} });
const db = createDb(sql);
try {
  await runMigrations(db);
  const [command, ...args] = process.argv.slice(2);
  await run(db, command, args);
} catch (error) {
  process.exitCode = 1;
  if (!(error instanceof CliError)) {
    throw error;
  }
  process.stderr.write(`${error.message}\n`);
} finally {
  await sql.end({ timeout: 5 });
}
