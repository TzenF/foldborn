import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import type pg from 'pg';
import type { Backup } from '../../../rules/src/campaign.ts';

/** The same folder, as the server and as the database see it (docker-compose.yml). */
const HERE = process.env['BACKUPS'] ?? new URL('../../../backups', import.meta.url).pathname;
const THERE = process.env['DB_BACKUPS'] ?? '/backups';

/** The copies made by themselves have a name of their own: those made by hand are never deleted. */
const AUTOMATIC = /^fight-[\d-]+\.dump$/;
const KEPT = 30;

/** Lists the copies made by themselves, the oldest first. */
async function list(): Promise<string[]> {
  const files = await readdir(HERE).catch(() => []);
  return files.filter((file) => AUTOMATIC.test(file)).sort();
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

/**
 * Copies the whole database into a file, then deletes the oldest copies. PostgreSQL runs its own `pg_dump`, which the
 * image of the server does not have. The name of the file is only made of a date.
 */
export async function makeBackup(pool: pg.Pool): Promise<Backup> {
  await mkdir(HERE, { recursive: true });
  const { rows } = await pool.query<{ name: string }>('SELECT current_database() AS name');
  const database = rows[0]!.name;
  if (!/^\w+$/.test(database)) throw new Error(`Unexpected name of database: ${database}`);
  const name = `fight-${new Date().toISOString().replace(/\D/g, '-').slice(0, 23)}.dump`;
  const partial = `${HERE}/${name}.partial`;
  try {
    await pool.query(
      `COPY (SELECT 1) TO PROGRAM 'cat > /dev/null; pg_dump -U foldborn -Fc -f ${THERE}/${name}.partial ${database}'`,
    );
    await rename(partial, `${HERE}/${name}`);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
  for (const old of (await list()).slice(0, -KEPT)) await rm(`${HERE}/${old}`);
  return describe(name);
}
