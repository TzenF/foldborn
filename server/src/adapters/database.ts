import { readFile, readdir } from 'node:fs/promises';
import pg from 'pg';

const MIGRATIONS = new URL('../../../db/migrations/', import.meta.url);

/** Opens a pool of connections to a database. */
export function connect(url: string): pg.Pool {
  const pool = new pg.Pool({ connectionString: url });
  // Without this, losing the database while idle would stop the server.
  pool.on('error', (error) => console.error('Database connection lost:', error.message));
  return pool;
}

/** Runs some work in one transaction: everything is kept, or nothing is. */
export async function inTransaction<T>(
  pool: pg.Pool,
  work: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/** Lists the files of the migrations, in order. */
async function migrationFiles(): Promise<string[]> {
  return (await readdir(MIGRATIONS)).filter((file) => file.endsWith('.sql')).sort();
}

/** Lists the migrations that a database received and that this version does not know; nothing when it is no Foldborn. */
export async function unknownMigrations(pool: pg.Pool): Promise<string[] | undefined> {
  const { rows: tables } = await pool.query<{ found: boolean }>(
    `SELECT to_regclass('schema_migrations') IS NOT NULL
        AND to_regclass('campaigns') IS NOT NULL AS found`,
  );
  if (!tables[0]!.found) return undefined;
  const files = await migrationFiles();
  const { rows } = await pool.query<{ name: string }>('SELECT name FROM schema_migrations');
  return rows.map(({ name }) => name).filter((name) => !files.includes(name));
}

/** Applies the migrations that this database has not received yet, in order. */
export async function migrate(pool: pg.Pool): Promise<string[]> {
  const files = await migrationFiles();
  return inTransaction(pool, async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(4301)'); // one server at a time
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
    const { rows } = await client.query<{ name: string }>('SELECT name FROM schema_migrations');
    const done = new Set(rows.map(({ name }) => name));
    const missing = files.filter((file) => !done.has(file));
    for (const file of missing) {
      await client.query(await readFile(new URL(file, MIGRATIONS), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    }
    return missing;
  });
}
