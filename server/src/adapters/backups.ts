import { chmod, mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import type pg from 'pg';
import type { Backup } from '../../../rules/src/campaign.ts';

/** The same folder, as the server and as the database see it (docker-compose.yml). */
const HERE = process.env['BACKUPS'] ?? new URL('../../../backups', import.meta.url).pathname;
const THERE = process.env['DB_BACKUPS'] ?? '/backups';

/**
 * Why a copy was made: a fight ended, a new day began, or an older copy was about to replace everything. The name of the
 * file starts with it. Those made by hand start with `foldborn`.
 */
export type Occasion = 'fight' | 'day' | 'before';

/** The copies made by themselves replace the oldest of their kind. The others are never deleted. */
const AUTOMATIC = /^(?:fight|day)-[\d-]+\.dump$/;
const KEPT = 30;

/** The names that can safely be given to a program of the database: no quote, no dollar, no slash. */
const SAFE = /^\w[\w .()-]*\.dump$/;

/** A copy found in the folder. */
export interface Copy {
  readonly name: string;
  /** When it was made, as the copy itself says; nothing when it cannot be read. */
  readonly at: Date | null;
}

/** Lists the copies of a kind made by themselves, the oldest first. */
async function list(occasion?: Occasion): Promise<string[]> {
  const files = await readdir(HERE).catch(() => []);
  /** Reads the date in the name of a copy. */
  const date = (name: string) => name.slice(name.indexOf('-'));
  return files
    .filter((file) => AUTOMATIC.test(file) && (!occasion || file.startsWith(`${occasion}-`)))
    .sort((a, b) => date(a).localeCompare(date(b)));
}

/** Describes a copy. */
async function describe(name: string): Promise<Backup> {
  return { name, at: (await stat(`${HERE}/${name}`)).mtime.toISOString() };
}

/** Finds the latest of the copies made by themselves. */
export async function lastBackup(): Promise<Backup | null> {
  const name = (await list()).at(-1);
  return name ? describe(name) : null;
}

/** Writes a moment the way the names of the copies do. */
function stamp(moment: Date): string {
  return moment.toISOString().replace(/\D/g, '-').slice(0, 23);
}

/**
 * Copies the whole database into a file, then deletes the oldest copies of the same kind. PostgreSQL runs its own
 * `pg_dump`, which the image of the server does not have. The name of the file is only made of a word and a date.
 */
export async function makeBackup(pool: pg.Pool, occasion: Occasion = 'fight'): Promise<Backup> {
  await mkdir(HERE, { recursive: true });
  const { rows } = await pool.query<{ name: string }>('SELECT current_database() AS name');
  const database = rows[0]!.name;
  if (!/^\w+$/.test(database)) throw new Error(`Unexpected name of database: ${database}`);
  const name = `${occasion}-${stamp(new Date())}.dump`;
  const partial = `${HERE}/${name}.partial`;
  try {
    // On Linux, the database may not create a file in this folder: it only fills the one it is given.
    await writeFile(partial, '');
    await chmod(partial, 0o666);
    await pool.query(
      `COPY (SELECT 1) TO PROGRAM 'cat > /dev/null; pg_dump -U foldborn -Fc -f ${THERE}/${name}.partial ${database}'`,
    );
    await chmod(partial, 0o644);
    await rename(partial, `${HERE}/${name}`);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
  if (occasion !== 'before')
    for (const old of (await list(occasion)).slice(0, -KEPT)) await rm(`${HERE}/${old}`);
  return describe(name);
}

/** Copies the database once a day, unless it holds no campaign; tells what was copied. */
export async function copyOfTheDay(pool: pg.Pool): Promise<Backup | null> {
  const today = `day-${stamp(new Date()).slice(0, 10)}`;
  if ((await list('day')).some((name) => name.startsWith(today))) return null;
  // The very first start comes before the tables.
  const { rows } = await pool.query<{ found: boolean }>(
    `SELECT to_regclass('campaigns') IS NOT NULL AS found`,
  );
  if (!rows[0]!.found) return null;
  const campaigns = await pool.query('SELECT 1 FROM campaigns LIMIT 1');
  return campaigns.rowCount ? makeBackup(pool, 'day') : null;
}

/** Lists every copy of the folder, the latest first, those that cannot be read at the end. */
export async function listCopies(pool: pg.Pool): Promise<Copy[]> {
  const files = (await readdir(HERE).catch(() => [])).filter((file) => file.endsWith('.dump'));
  const client = await pool.connect();
  try {
    await client.query('CREATE TEMP TABLE header (line text)');
    const copies: Copy[] = [];
    for (const name of files) copies.push({ name, at: await dateOf(client, name) });
    return copies.sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
  } finally {
    await client.query('DROP TABLE IF EXISTS header');
    client.release();
  }
}

/** Reads in a copy when it was made: the date of a file changes when it goes from one computer to another. */
async function dateOf(client: pg.PoolClient, name: string): Promise<Date | null> {
  if (!SAFE.test(name)) return null;
  await client.query('TRUNCATE header');
  await client.query(
    `COPY header FROM PROGRAM 'pg_restore -l "${THERE}/${name}" 2> /dev/null | sed -n "s/^; *Archive created at //p"'`,
  );
  const { rows } = await client.query<{ line: string }>('SELECT line FROM header');
  const at = new Date(rows[0]?.line.replace(' ', 'T').replace(' UTC', 'Z') ?? '');
  return Number.isNaN(at.getTime()) ? null : at;
}

/** Pours a copy into an empty database; fails when the copy is damaged. */
export async function pour(pool: pg.Pool, name: string, database: string): Promise<void> {
  if (!SAFE.test(name) || !/^\w+$/.test(database)) throw new Error(`Unexpected name: ${name}`);
  await pool.query(
    `COPY (SELECT 1) TO PROGRAM 'cat > /dev/null; pg_restore -U foldborn --exit-on-error -d ${database} "${THERE}/${name}"'`,
  );
}
